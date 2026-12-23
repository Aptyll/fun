"""Clothes for the people in human.py. Whatever is worn on the body is laid over a `Trunk`, so that it has thickness, opens where it is buttoned and folds where it is held.

`B` is the wearer's trunk, `off` how far a layer lies above it in metres. Angles are in degrees: 0 is the front, positive towards the left hand (+x).
"""
from human import *


def paints():
    """What several people wear; everybody's own colours are in their own files."""
    stuff("linen", "#c6b496", "#e6d8bc", "#f6ecd6", "#fff8e8", "#7e6858")
    stuff("thread", "#a89878", "#c8b894", "#dccfae", "#eee2c4", "#6a5a4c")
    paint("boot", dark="#3e2a24", mid="#5c4034", light="#7e5c48", edge="#b08a68", cavity="#1c1216", wear=0.7, wear_r=0.010, bump=0.2, ao_dist=0.08, scale=5, rough=0.62)
    paint("apple", dark="#7c2e22", mid="#a84c34", light="#d08458", edge="#f0b890", cavity="#3a1618", wear=0.2, wear_r=0.01, bump=0.08, rough=0.6)
    paint("pane", dark="#8a6a44", mid="#b8965e", light="#dcc088", edge="#f0dcac", cavity="#4a3424", wear=0.3, wear_r=0.004, bump=0.02, rough=0.3)
    paint("hide", dark="#5a3a2a", mid="#7e5640", light="#a67a58", edge="#d0a680", cavity="#2a1a1a", wear=0.7, wear_r=0.010, bump=0.2, ao_dist=0.08, scale=5, rough=0.65)


def sleeves(v, r, start=0.0, end=0.97, **k):
    return [v.arm_volume(n, r, start, end, **k) for n in "LR"]


def _angle(B, p):
    yc = np.asarray(B._f[2](np.clip(p[:, 2], B.lo, B.hi)))
    return np.degrees(np.arctan2(p[:, 0], -(p[:, 1] - yc))), np.hypot(p[:, 0], p[:, 1] - yc)


def garment(v, B, mat, arms=None, off=0.012, z=(0.6, 1.2), gap=(), tris=2400, bag=None, wrinkle=0.004, inner=None, x=0.6, vox=0.0078, k=0.035, seed=0):
    """Shirt, waistcoat or the upper half of a coat, with its sleeves in the same cloth. `gap`: (height, half angle) pairs of a front that stands open, down to the layer `inner`
    metres above the body. `bag`: (height, how far, how high) where it is full above a belt."""
    ph = np.random.default_rng(seed).uniform(0, 6, 3)
    G_ = np.array(sorted(gap), float) if gap else None

    def body(p):
        pull = wrinkle * np.sin(p[:, 2] * 55 + np.abs(p[:, 0]) * 24 + ph[0]) * np.exp(-((p[:, 2] - z[0] - 0.10) / 0.07) ** 2)
        pit = 1.2 * wrinkle * np.sin((np.abs(p[:, 0]) * 0.7 - p[:, 2]) * 74 + ph[1]) * np.exp(-((np.abs(p[:, 0]) - v.at("armL").x * 0.95) / 0.05) ** 2 - ((p[:, 2] - v.at("armL").z + 0.11) / 0.07) ** 2)
        full = bag[1] * np.exp(-((p[:, 2] - bag[0]) / bag[2]) ** 2) if bag else 0
        return np.maximum(B.volume(p) - off - pull - pit - full, np.maximum(p[:, 2] - z[1], z[0] - p[:, 2]))

    def cut(p):
        d = np.full(len(p), -1.0)
        if G_ is not None:
            a, r = _angle(B, p)
            w = np.radians(np.abs(a) - np.interp(p[:, 2], G_[:, 0], G_[:, 1])) * r
            d = np.maximum(d, np.minimum(-w, B.volume(p) - (min(inner, -0.014) if inner is not None else off - 0.022)))  # well below the shirt, or its dark bottom shows through in splinters
        return d
    if arms:
        return v.top(body, arms, mat, tris, vox, (min(z[0], v.at("handL").z - 0.06) - 0.02, max(z[1], v.at("armL").z + 0.14) + 0.02), x, k, cut=cut)
    ob = model(lambda p: smax(0.006, body(p), cut(p)), (-0.5, -0.5, z[0] - 0.02), (0.5, 0.5, z[1] + 0.02), vox, mat, tris)
    return v.dress(ob, points(ob))


def skirts(v, B, mat, z0, z1, off, gap=0, n=9, seed=1, amp=0.035, flare=0.05, nu=64, nv=8, thick=0.016, full=0.7, hem=None, roll=0.006):
    """The part of a coat or dress below the belt; `gap` is half the opening at the front."""
    return v.by(B.hang(z0, z1, mat, gap, 360 - gap, off=off, thick=thick, fold=folds(n, seed), amp=amp, flare=flare, nu=nu, nv=nv, hem=hem, roll=roll), v.skirt(full))


def lapels(v, B, mat, off, low, high, a0, a1, w=22, thick=0.012):
    """Turned back edges from the button at `low` up to the collar."""
    for s in (-1, 1):
        def f(a, b, s=s):
            wide = w * a * min(1, 0.25 + 1.3 * b) * (1 - 0.55 * max(0, b - 0.72) / 0.28)
            return B.on(s * (a0 + (a1 - a0) * b + wide), low + (high - low) * b, off + 0.012 * math.sin(math.pi * a))
        v.by(sheet(f, 4, 7, mat, thick), v.torso)


def collar(v, B, mat, z, off, high=0.06, gap=26, flare=0.018, thick=0.016, w="chest"):
    f = lambda u, t: B.on(gap + (360 - 2 * gap) * u, z, off + flare * t) + V((0, 0.10 * high * t, high * t * (0.80 + 0.25 * (1 - math.cos(TAU * u)) / 2)))
    v.by(sheet(f, 26, 3, mat, thick), v.torso)


def belt(v, B, z, off, mat="hide", r=0.020, buckle="brass", at=0, tilt=0.0):
    v.by(B.ring(z, off, r, mat, 8, wave=lambda a: tilt * math.sin(a)), v.torso)
    if buckle:
        p = B.on(at, z, off + r * 0.9)
        d = V((math.sin(math.radians(at)), -math.cos(math.radians(at)), 0))
        v.by(aim(arc(r * 0.75, r * 1.25, -0.005, 0.005, 0, 360, buckle, 14, 0.002, 0.002), p, d), v.torso)


def studs(v, B, at, off, r=0.013, mat="brass", w=None):
    """Buttons at (angle, height)."""
    v.by([aim(cyl(r, 0.009, mat, 12, 0.003), B.on(a, z, off), V((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0.05))) for a, z in at], w or v.torso)


def patch_pocket(v, B, a, z, off, mat, wide=22, high=0.10, flap=True, w=None, sew=True):
    w = w or v.skirt(0.6)
    v.by(B.hang(z, z + high, mat, a - wide / 2, a + wide / 2, off=off, thick=0.012, nu=8, nv=3), w)
    if flap:
        v.by(B.hang(z + high * 0.62, z + high * 1.08, mat, a - wide * 0.55, a + wide * 0.55, off=off + 0.010, thick=0.011, nu=8, nv=2), w)
    if sew:
        v.by(stitches([B.on(a - wide * 0.42 + wide * 0.84 * i / 6, z + 0.012, off + 0.009) for i in range(7)], "thread"), w)


def trousers(v, mat, r=(0.100, 0.076, 0.064), low=0.16, seed=0, tris=1500, wide=1.0, baggy=0.0):
    """Both legs and the seat in one piece, creased behind the knee and bunched where they meet the boots."""
    T, K, F = (np.array(v.at(b + "L")) for b in ("thigh", "shin", "foot"))
    end = F + (K - F) * ((low - F[2]) / (K[2] - F[2]))
    leg = blend(0.03, slimb(T, K, r[0], r[1]), slimb(K, end, r[1], r[2]))
    seat = sball((0, 0.012, T[2] + 0.030), (T[0] + r[0] * 0.98, r[0] * 1.25 * wide, 0.115))
    ph = np.random.default_rng(seed).uniform(0, 6, 3)

    def f(p):
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        s = np.sign(p[:, 0])
        d = smin(0.03, seat(p), leg(q))
        k = 0.0055 * np.sin(p[:, 2] * 88 + p[:, 1] * 30 + ph[0] + s) * np.exp(-((p[:, 2] - K[2]) / 0.055) ** 2)
        k += 0.0070 * np.sin(p[:, 2] * 105 + p[:, 1] * 22 + ph[1] + 2 * s) * np.exp(-((p[:, 2] - low - 0.045) / 0.045) ** 2)
        k += 0.0040 * np.sin((p[:, 2] + q[:, 0]) * 70 + ph[2]) * np.exp(-((p[:, 2] - T[2] + 0.05) / 0.05) ** 2)
        k += baggy * np.exp(-((p[:, 2] - low - 0.07) / 0.06) ** 2)
        return np.maximum(d - k, low - p[:, 2])
    x = T[0] + F[0] + r[0]
    v.by(model(f, (-x, -0.30, low - 0.02), (x, 0.30, T[2] + 0.20), 0.0078, mat, tris), v.trousers)


def cuffs(v, mat, t=0.95, r=0.050, wide=0.05, thick=0.012, turn=0.004, sides="LR"):
    """A band round the end of each sleeve, at a share of the way from elbow to wrist."""
    for n in sides:
        E, H = v.at("fore" + n), v.at("hand" + n)
        d = (H - E).normalized()
        v.on_arm(aim(arc(r - thick, r, -wide / 2, wide / 2, 0, 360, mat, 18, 0.004, 0.004), E.lerp(H, t), d), n)


def shawl(v, c, rx, ry, r, mat, tris=1900, tilt=0.16, ribs=5.5, tail=None, knot=None, vox=0.0068, share=0.62):
    """A knitted scarf once round the neck. `tail`: (function (a, c) for the hanging end, segments), `knot`: (place, radii)."""
    c = np.array(c, float)

    def roll(p):
        q = p - c
        z = q[:, 2] - tilt * q[:, 1]
        a = np.arctan2(q[:, 0] / rx, -q[:, 1] / ry)
        m = (rx + ry) / 2
        e = (np.hypot(q[:, 0] / rx, q[:, 1] / ry) - 1) * m
        z = z - 0.25 * r * np.sin(a * 2 + 0.6)
        d = np.hypot(e, z / 1.12) - r * (1 + 0.11 * np.sin(a * 3 + 1))
        t = np.arctan2(z, e) + 0.35 * np.sin(a * 2)
        return 0.8 * (d - 0.09 * r * np.abs(np.sin(t * ribs)) - 0.15 * r * np.sin(a * 4 + t))
    b = np.array((rx + 2.2 * r, ry + 2.2 * r, r * 2.6))
    o = model(roll, c - b, c + b, vox, mat, tris)
    v.still.append(weigh(o, v.order, {"chest": share, "neck": 1 - share}))
    if knot:
        tied(v, *knot, mat)
    if tail:
        f, n = tail
        v.by(sheet(f, 12, n, mat, r * 0.36), v.torso)
        for i in range(5):
            q = f((i + 0.5) / 5, 1.0)
            v.by(tube([q, q + V((0.001 * i, 0, -0.018)), q + V((0.003 * (i - 2), 0, -0.036))], [0.006, 0.005, 0.0075], mat, 5, subdiv=1), v.torso)


def tied(v, at, r, mat, tris=420):
    """The knot of a scarf: one turn of ribbed cloth pulled tight round the hanging end, fuller above than below."""
    at, r = np.array(at, float), np.array(r, float)

    def f(p):
        q = (p - at) / r
        q[:, 0] = q[:, 0] * (1 + 0.22 * q[:, 2]) + 0.18 * q[:, 2]
        d = (np.abs(q) ** 2.6).sum(1) ** (1 / 2.6) - 1
        d += 0.07 * np.abs(np.sin(q[:, 2] * 4.4 + q[:, 0] * 1.5)) + 0.16 * np.exp(-((q[:, 2] - 0.15 - 0.5 * q[:, 0]) / 0.16) ** 2)
        return 0.7 * d * r.min()
    v.by(model(f, at - r * 1.5, at + r * 1.5, float(r.min()) / 9, mat, tris), "chest")


def tail_on(B, deg, z0, z1, off, wide=0.07, sway=5):
    """The hanging end of a scarf, down the front of a body."""
    return lambda a, c: B.on(deg + sway * math.sin(c * 4), z1 + (z0 - z1) * c, off + 0.007 * math.sin(c * 6 + a * 2) + 0.0045 * abs(math.sin(a * math.pi * 3))) + V(((a - 0.5) * wide * (1 + 0.2 * c), 0, 0))


# ------------------------------------------------------------------ on the head, in head heights

def onhead(v, f, lo, hi, mat, tris, vox=0.009, bone="head", rgb=None):
    o = model(f, lo, hi, vox, mat, tris, rgb)
    q = points(o)
    o.data.transform(Matrix.Translation(v.C) @ Matrix.Scale(v.h, 4))
    v.still.append(weigh(o, v.order, bone(q) if callable(bone) else {bone: 1.0}))
    return o


def hat(v, mat, band, rx=0.37, ry=0.42, y=0.05, z=0.27, high=0.34, top=0.86, brim=0.16, droop=0.05, dent=0.0, lean=(0.0, 0.0), curl=0.0, tilt=0.0, tris=1700, soft=0.03, wave=0.012, crease=0.0):
    """Crown, band and brim. `dent` knocks a hollow into one side, `crease` folds the top, `droop` lets the brim hang and `curl` turns its sides up."""
    c = np.array((0, y, z))
    ct, st = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))

    def local(p):
        q = p - c
        q = np.stack([q[:, 0], q[:, 1] * ct + q[:, 2] * st, -q[:, 1] * st + q[:, 2] * ct], 1)
        t = np.clip(q[:, 2] / high, 0, 1.2)
        return np.stack([q[:, 0] - lean[0] * t ** 1.5, q[:, 1] - lean[1] * t ** 1.5, q[:, 2]], 1), t

    def crown(q, t, off=0.0):
        k = 1 - (1 - top) * np.clip(t, 0, 1) ** 1.2 - 0.03 * np.sin(math.pi * np.clip(t, 0, 1))
        e = (np.hypot(q[:, 0] / (rx * k), q[:, 1] / (ry * k)) - 1) * min(rx, ry) - off
        up = q[:, 2] - high + crease * np.exp(-(q[:, 0] / 0.09) ** 2) + 0.10 * (q[:, 0] ** 2 + q[:, 1] ** 2)
        d = smax(soft, e, up)
        if dent:
            d = smax(0.05, d, -(np.linalg.norm((q - (rx * 0.98, -ry * 0.55, high * 0.66)) / (0.8, 1.0, 1.3), axis=1) - dent))
        return d

    def edge(q):
        a = np.arctan2(q[:, 0], -q[:, 1])
        r = np.hypot(q[:, 0] / rx, q[:, 1] / ry)
        out = np.maximum((r - 1) * (rx + ry) / 2, 0)
        h = -droop * (out / brim) ** 1.4 + curl * np.sin(a) ** 2 * (out / brim) ** 2 + wave * np.sin(a * 3 + 1) * out / brim
        return smax(0.012, np.abs(q[:, 2] - h) - 0.017, (r - 1) * (rx + ry) / 2 - brim * (1 + 0.05 * np.sin(a * 2 + 2)))

    def f(p):
        q, t = local(p)
        d = smin(0.018, np.maximum(crown(q, t), -q[:, 2] - 0.012), edge(q))
        return d

    def g(p):
        q, t = local(p)
        return smax(0.008, np.abs(crown(q, t, 0.004)) - 0.014, np.abs(q[:, 2] - 0.050) - 0.040)
    m = max(rx, ry) + brim + 0.06
    onhead(v, f, (-m, y - m, z - 0.25), (m, y + m, z + high + 0.14), mat, tris, 0.010)
    if band:
        onhead(v, g, (-rx - 0.1, y - ry - 0.1, z - 0.12), (rx + 0.1, y + ry + 0.1, z + 0.22), band, 700, 0.009)


def flatcap(v, mat, rx=0.40, ry=0.44, y=0.03, z=0.24, tilt=-6):
    """Small, soft and a little too old."""
    t = math.radians(tilt)
    crown = blend(0.05, sball((0.015, 0.05, 0.060), (rx, ry, 0.115)), sball((0.02, -0.12, 0.030), (rx * 0.86, ry * 0.80, 0.085)))
    peak = lambda q: smax(0.010, np.abs(q[:, 2] + 0.010 - 0.30 * (q[:, 1] + 0.36) + 0.8 * q[:, 0] ** 2) - 0.015, np.hypot(q[:, 0] / 0.30, (q[:, 1] + 0.34) / 0.19) - 1)

    def f(p):
        q = p - (0, y, z)
        q = np.stack([q[:, 0], q[:, 1] * math.cos(t) + q[:, 2] * math.sin(t), -q[:, 1] * math.sin(t) + q[:, 2] * math.cos(t)], 1)
        a = np.arctan2(q[:, 0], q[:, 1])
        d = np.maximum(crown(q) - 0.005 * np.sin(a * 6) * S2((q[:, 2] - 0.03) / 0.1), -0.005 - q[:, 2])
        return smin(0.02, d, np.maximum(peak(q), q[:, 1] + 0.22))
    onhead(v, f, (-0.56, -0.70, z - 0.22), (0.56, 0.62, z + 0.26), mat, 1500)
    onhead(v, lambda p: np.linalg.norm(p - (0.015, y + 0.07, z + 0.175), axis=1) - 0.028, (-0.05, y, z + 0.1), (0.08, y + 0.14, z + 0.24), mat, 60, 0.012)


# ------------------------------------------------------------------ things people carry

def satchel(v, B, a, z, off, size, mat, strap=(-34, 1.1, 40), strap_r=0.014, flap=True, w=None):
    """A bag at angle `a` whose strap crosses to the other shoulder: strap = (angle at the front of the shoulder, height, angle behind)."""
    w = w or v.skirt(0.35)
    o = B.on(a, z, off + size[1] / 2)
    turn = math.radians(a)
    X, N = np.array((math.cos(turn), math.sin(turn), 0)), np.array((math.sin(turn), -math.cos(turn), 0))
    c = np.array(o)
    h = np.array(size) / 2
    def local(p):
        q = p - c
        return np.stack([q @ X, q @ N, q[:, 2]], 1)
    sag = lambda q: 0.10 * size[2] * (q[:, 0] / h[0]) ** 2
    bag = lambda p: (lambda q: brick((0, 0, 0), h, min(size) * 0.28)(np.stack([q[:, 0] * (1 + 0.10 * q[:, 2] / h[2]), q[:, 1] * (1 + 0.25 * q[:, 2] / h[2]), q[:, 2] - sag(q) * 0.6], 1)) - 0.003 * np.sin(q[:, 0] * 40 + q[:, 2] * 25))(local(p))
    m = max(size) * 0.75 + 0.03
    v.by(model(bag, c - m, c + m, 0.0075, mat, 420), w)
    if flap:
        lid_ = lambda p: (lambda q: smax(0.006, np.abs(q[:, 1] - h[1] - 0.004) - 0.007, np.maximum(np.abs(q[:, 0]) - h[0] * 1.03, np.abs(q[:, 2] - h[2] * 0.40 - 0.35 * sag(q)) - h[2] * 0.62)))(local(p))
        top = lambda p: (lambda q: smax(0.006, np.abs(q[:, 2] - h[2] * 1.02) - 0.008, np.maximum(np.abs(q[:, 0]) - h[0] * 1.03, np.abs(q[:, 1]) - h[1] * 1.05)))(local(p))
        v.by(model(blend(0.012, lid_, top), c - m, c + m, 0.0070, mat, 320), w)
        v.by(aim(cyl(0.013, 0.012, "brass", 12, 0.003), V(c + N * (h[1] + 0.014) + np.array((0, 0, -h[2] * 0.10))), V(N)), w)
    f0, zt, b0 = strap
    s = 1 if a > 0 else -1
    e = V(c) + V((0, 0, h[2] * 0.7))
    pts = [e + V(X * h[0]) * s * -0.6, B.on(s * 34, (e.z + zt) * 0.5, off * 0.9), B.on(f0, zt, off * 0.75), B.on(f0 * 2.2, zt + 0.055, off * 0.55), B.on(-s * (180 - b0), zt - 0.03, off * 0.75), B.on(s * 150, (e.z + zt) * 0.5, off * 0.9), e + V(X * h[0]) * s * 0.6]
    v.by(tube(pts, strap_r, mat, 8, subdiv=6), v.torso)
    return local, c, X, N


def bare_arm(v, n, r, start, end=1.02, tris=480, paint=None):
    """Forearm below a rolled sleeve."""
    f = v.arm_volume(n, r, start, end, crease=0, bunch=0)
    base, light, *_ = v.tones
    H, E = np.array(v.at("hand" + n)), np.array(v.at("fore" + n))

    def rgb(p, nr):
        t = np.clip(((p - E) @ (H - E)) / ((H - E) @ (H - E)), -0.5, 1)
        c = base + (light - base) * (0.35 * np.exp(-((t - 0.45) / 0.25) ** 2))[:, None]
        return paint(p, c, t) if paint else c
    v.on_arm(model(f, np.minimum(E, H) - 0.14, np.maximum(E, H) + 0.14, 0.0075, "skin", tris, rgb), n)


def rolled(v, n, r, mat, lining="linen", w=0.017):
    """The turned-up end of a sleeve above the elbow: three rolls, none quite level."""
    E, A = v.at("fore" + n), v.at("arm" + n)
    d = (E - A).normalized()
    u = d.cross(V((0, 1, 0))).normalized()
    q = d.cross(u)
    for i, (o, k, t) in enumerate(((-0.030, 1.0, 1.1), (-0.004, 1.04, 1.15), (0.018, 0.99, 0.95))):
        pts = [E + d * o + (u * math.cos(a) + q * math.sin(a)) * r * k * (1 + 0.03 * math.sin(3 * a + i)) + d * 0.006 * math.sin(a * 2 + i * 2) for a in [TAU * j / 16 for j in range(17)]]
        v.on_arm(tube(pts, w * t, mat if i else lining, 7, subdiv=1, cap=False), n)


def person(fn, paints_):
    """Runs one builder as a program: bake, or --preview=FILE."""
    reset()
    basics()
    paints()
    paints_()
    fn().finish()
