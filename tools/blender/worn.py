"""What the hero wears, by kind and rarity: public/models/worn/<kind>-<rarity>.glb, one small file each, so only what is worn is downloaded.

cloak  a sheet for the runtime cloth, cut and embroidered, and a clasped collar on the shoulders
mail   everything `plates` is in hero.py (breast, shoulders, forearms, thighs) in another make, with its own coat tails and tabard
charm  a lantern, acorn or leaf that swings from the belt
Same outline language as weapons.py: plain, then one curve and a stone, then pierced and hooked, then the rising sun.
Rest shapes of the sheets go to public/models/worn/cloth.json. Built around the skeleton in hero.py: change that, and rebuild this.
Usage: worn.py [--draft] [--preview=out.png] [name ...]   (names, or a kind such as `cloak`; none means all)
"""
import json

from sculpt import *
import hero as H
import wear
import weapons as W
from hero import AT, ORDER, body_at, round_plate
from weapons import both, lozenge, sun
from wear import CLOTH, METAL, RARITIES

CHARMS = ("lantern", "acorn", "leaf")
DROP = os.path.join(OUT, "worn")


def mats():
    H.mats()
    wear.mats()  # shared names take the item paints, so worn gear matches its icon


# ------------------------------------------------------------------ sheets

def sheet(F, cols, rows, cut, thick, mat, trim, lining, nu, nv, side=0.035, edge=0.05):
    """Like cloth_panel, but the lower edge follows v = cut(u). Cutting in cloth space keeps the simulated grid coarse and the outline sharp."""
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_cloth")

    us = sorted({0, 1, side, 1 - side} | {i / nu for i in range(nu + 1) if side * 1.3 < i / nu < 1 - side * 1.3})
    S = []
    for s in (1, -1):
        g = []
        for u in us:
            e = 0.5 / nu
            lean = (cut(min(1, u + e)) - cut(max(0, u - e))) / (min(1, u + e) - max(0, u - e))
            low, band = cut(u), edge * min(2.6, math.hypot(1, lean * 1.6))  # keeps the border even along steep cuts
            col = []
            for v in [(low - band) * j / nv for j in range(nv + 1)] + [low]:
                off = s * thick * (0.75 if u in (0, 1, side, 1 - side) or v >= low - band - 1e-6 else 0.5)
                p = bm.verts.new(Vector(F(u, v)) + out_of(F, u, v) * off)
                p[lay] = (u, v, off)
                col.append(p)
            g.append(col)
        S.append(g)
    A, B = S
    n, m = len(us) - 1, nv + 1
    for i in range(n):
        for j in range(m):
            e = 1 if i in (0, n - 1) or j == m - 1 else 0
            bm.faces.new((A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1])).material_index = e
            bm.faces.new((B[i + 1][j], B[i][j], B[i][j + 1], B[i + 1][j + 1])).material_index = e or 2
        for j in (0, m):
            bm.faces.new((A[i][j], B[i][j], B[i + 1][j], A[i + 1][j])).material_index = 1
    for i in (0, n):
        for j in range(m):
            bm.faces.new((A[i][j], A[i][j + 1], B[i][j + 1], B[i][j])).material_index = 1
    ob = kit._finish(bm, "sheet", None, 0, 0)
    for k in (mat, trim, lining):
        ob.data.materials.append(MATS[k])
    return ob, dict(cols=cols, rows=rows, rest=[list(F(i / (cols - 1), j / (rows - 1))) for j in range(rows) for i in range(cols)])


def out_of(F, u, v):
    e = 1e-3
    u, v = min(max(u, e), 1 - e), min(max(v, e), 1 - e)
    return (Vector(F(u + e, v)) - Vector(F(u - e, v))).cross(Vector(F(u, v + e)) - Vector(F(u, v - e))).normalized()


def stitch(F, u0, v0, objs, lift=0.004, squash=1.0):
    """Sews parts made flat (facing -Y, around the origin) onto a sheet, so they bend and swing with it."""
    e = 2e-3
    down = (Vector(F(u0, v0 + e)) - Vector(F(u0, v0 - e))).length / (2 * e)
    for ob in objs:
        at = ob.data.attributes.new("_cloth", "FLOAT_VECTOR", "POINT")
        for i, p in enumerate(ob.data.vertices):
            v = min(1.0, max(0.0, v0 - p.co.z / down))
            across = (Vector(F(u0 + e, v)) - Vector(F(u0 - e, v))).length / (2 * e)
            u, off = min(1.0, max(0.0, u0 - p.co.x / across)), lift - p.co.y * squash
            at.data[i].vector = (u, v, off)
            p.co = Vector(F(u, v)) + out_of(F, u, v) * off
    return objs


def seam(F, pts, r, mat, lift=0.010, sub=2):
    """Raised cord along (u, v) points of a sheet."""
    n = len(pts)
    ob = tube([(0, 0, k) for k in range(n)], [r] * n, mat, 5, subdiv=sub)
    at = ob.data.attributes.new("_cloth", "FLOAT_VECTOR", "POINT")
    P = np.array(pts, float)
    for i, p in enumerate(ob.data.vertices):
        k = min(n - 1.0, max(0.0, p.co.z))
        u, v = (float(np.interp(k, range(n), P[:, q])) for q in (0, 1))
        j = min(n - 2, int(k))
        d = P[j + 1] - P[j]
        e = 2e-3
        fu, fv = Vector(F(min(1, u + e), v)) - Vector(F(max(0, u - e), v)), Vector(F(u, min(1, v + e))) - Vector(F(u, max(0, v - e)))
        su, sv = fu.length / (2 * e), fv.length / (2 * e)
        w = np.array((-d[1] * sv, d[0] * su))
        w /= np.linalg.norm(w) or 1
        taper = 0.45 + 0.55 * min(1, min(k, n - 1 - k) / 0.8)
        u, v, off = u + w[0] * p.co.x * taper / su, v + w[1] * p.co.x * taper / sv, lift + p.co.y * taper
        at.data[i].vector = (u, v, off)
        p.co = Vector(F(u, v)) + out_of(F, u, v) * off
    return ob


# ------------------------------------------------------------------ cloaks

def collar_roll(cloth, r=0.040):
    """Cloth gathered over the shoulders, open under the chin."""
    pts = []
    for a in np.linspace(math.radians(52), math.radians(308), 15):
        pts.append((0.226 * math.sin(a), 0.022 - 0.150 * math.cos(a), 1.505 + 0.020 * math.cos(a) - 0.028 * abs(math.sin(a)) ** 3))
    return tube(pts, [r * 0.6] + [r] * 13 + [r * 0.6], cloth, 10, ridges=3, ridge=0.10, twist=0.35, subdiv=2)


def brooch(s, m, size=1.0):
    p = [cyl(0.044 * size, 0.026, m, 12, 0.006, rot=(90, 0, 0)), lathe([(0.027 * size, 0), (0.021 * size, 0.012), (0.001, 0.018)], "core", 8, loc=(0, -0.024, 0), rot=(90, 0, 0))]
    return [xf(o, (s * 0.150, -0.088, 1.492), (-14, 0, s * 38)) for o in p]


def chain(m, sag, r=0.0085, n=11):
    pts = [Vector((0.150 * x, -0.128 - 0.050 * (1 - x * x), 1.488 - sag * (1 - x * x))) for x in np.linspace(-1, 1, n)]
    return tube(pts, r, m, 6, subdiv=2)


def feather(a, b, w, s, mat, y=0.0, depth=0.030):
    """Curved blade of a wing from the origin out to (a, b), about w wide at its root."""
    return W.plate([(-0.02, -w * 0.35), (a * 0.45, -w * 0.25 + b * 0.10), (a * 0.85, b * 0.42), (a, b), (a * 0.62, b * 0.74), (a * 0.26, b * 0.42 + w * 0.45), (-0.02, w * 0.65)], s, depth, mat, 0.006, y)


def fins(rows, out):
    """Wings behind the shoulders, clear of the plates in front and of the hood between them. rows: (material, out, up, width), top first."""
    for i, (mat, a, b, w) in enumerate(rows):
        out += both(lambda s: [xf(feather(a, b, w, s, mat), (s * (0.150 + 0.022 * i), 0.190 + 0.014 * i, 1.590 - 0.062 * i), (8, 0, s * 16))])


def cloak(r):
    m, cloth = METAL[r], CLOTH[r]
    length, spread = dict(common=(0.98, 0.22), magic=(1.14, 0.30), rare=(1.20, 0.34), legendary=(1.24, 0.42))[r]
    F = H.cape_shape(length, spread)

    def cut(u):
        a = abs(2 * u - 1)
        if r == "common":
            return 0.965 - 0.020 * (0.5 + 0.5 * math.sin(31 * u)) - 0.015 * (0.5 + 0.5 * math.sin(53 * u + 1))
        if r == "magic":  # one long curve, longest at the two corners
            return 0.80 + 0.20 * a ** 1.7
        if r == "rare":  # five hooked points
            return 1.0 - 0.27 * abs(2 * ((5 * u) % 1) - 1) ** 1.25 - 0.05 * a
        q = (7 * u) % 1  # seven feathers, the middle ones longest
        return (1.0 - 0.13 * a ** 1.5) - 0.24 * (1 - math.sin(math.pi * q) ** 0.55)
    ob, info = sheet(F, 9, 10, cut, 0.016, cloth, "leather" if r == "common" else m, "lining", dict(common=26, magic=28, rare=50, legendary=70)[r], 18, edge=0.030 if r == "common" else 0.042)
    info["bone"] = "chest"
    sewn, stiff = [ob], [collar_roll(cloth)]
    if r == "common":  # a mended traveller's cloak: one patch, a cord at the throat
        patch = [box((0.17, 0.010, 0.15), "leather", 0.004, 1, loc=(0, 0, -0.075), rot=(0, 9, 0))] + [box((0.034, 0.018, 0.010), "dry", 0.002, 1, loc=(x, 0, z)) for x, z in ((-0.085, 0.04), (0.085, 0.02), (-0.075, -0.05), (0.075, -0.06))]
        sewn += stitch(F, 0.69, 0.66, patch, 0.010) + [seam(F, [(0.10, 0.22), (0.35, 0.20), (0.65, 0.20), (0.90, 0.22)], 0.007, "leather")]
        stiff += [chain("leather", 0.020, 0.010)] + both(lambda s: [xf(cyl(0.030, 0.022, "leather", 8, 0.005, rot=(90, 0, 0)), (s * 0.150, -0.092, 1.492), (-14, 0, s * 38))])
        return sewn, stiff, info
    stiff += both(lambda s: brooch(s, m, dict(magic=0.95, rare=1.05, legendary=1.2)[r])) + [chain(m, 0.045)]
    if r == "magic":  # one sweep of bronze over the back and one stone
        arch = [(0.5 + 0.40 * math.sin(a), 0.66 - 0.36 * math.cos(a)) for a in np.linspace(-1.9, 1.9, 15)]
        sewn += [seam(F, arch, 0.012, m)]
        sewn += stitch(F, 0.5, 0.60, [lozenge(0, 0.052, 0.080, 0.044, "core"), lozenge(0, 0.080, 0.116, 0.026, m)], 0.012)
    if r == "rare":  # a rib to every point, stones at the tips, hooks behind the shoulders
        for k in range(5):
            u = (k + 0.5) / 5
            sewn += [seam(F, [(0.5 + (u - 0.5) * q, v) for q, v in ((0.35, 0.22), (0.72, 0.42), (0.93, 0.64), (1.0, cut(u) - 0.09))], 0.011, m)]
            sewn += stitch(F, u, cut(u) - 0.105, [lozenge(0, 0.026, 0.050, 0.046, "core"), lozenge(0, 0.040, 0.072, 0.030, m)], 0.010)
        sewn += stitch(F, 0.5, 0.27, [lozenge(0, 0.030, 0.050, 0.050, "core"), lozenge(0, 0.050, 0.080, 0.032, "pale")], 0.012)
        fins([(m, 0.20, 0.27, 0.090), ("pale", 0.25, 0.15, 0.085)], stiff)
    if r == "legendary":  # a mantle of feathers with burning quills under a rising sun
        for k in range(7):
            u = (k + 0.5) / 7
            sewn += [seam(F, [(0.5 + (u - 0.5) * q, v) for q, v in ((0.55, 0.40), (0.82, 0.56), (0.96, 0.74), (1.0, cut(u) - 0.075))], 0.013, m if k % 2 else "core")]
        sewn += stitch(F, 0.5, 0.34, [o for o in sun(0, 1.12, range(-7, 7), ())], 0.014, 0.8)
        fins([(m, 0.23, 0.36, 0.105), ("pale", 0.29, 0.24, 0.100), (m, 0.30, 0.11, 0.090)], stiff)
    return sewn, stiff, info
    stiff += both(lambda s: brooch(s, m, dict(magic=0.95, rare=1.05, legendary=1.2)[r])) + [chain(m, 0.045)]
    if r == "magic":  # one sweep of bronze over the back and one stone
        arch = [(0.5 + 0.40 * math.sin(a), 0.66 - 0.36 * math.cos(a)) for a in np.linspace(-1.9, 1.9, 15)]
        sewn += [seam(F, arch, 0.012, m)]
        sewn += stitch(F, 0.5, 0.60, [lozenge(0, 0.052, 0.080, 0.044, "core"), lozenge(0, 0.080, 0.116, 0.026, m)], 0.012)
    if r == "rare":  # a rib to every point, stones at the tips, hooks behind the shoulders
        for k in range(5):
            u = (k + 0.5) / 5
            sewn += [seam(F, [(0.5 + (u - 0.5) * q, v) for q, v in ((0.35, 0.22), (0.72, 0.42), (0.93, 0.64), (1.0, cut(u) - 0.09))], 0.011, m)]
            sewn += stitch(F, u, cut(u) - 0.105, [lozenge(0, 0.026, 0.050, 0.046, "core"), lozenge(0, 0.040, 0.072, 0.030, m)], 0.010)
        sewn += stitch(F, 0.5, 0.27, [lozenge(0, 0.030, 0.050, 0.050, "core"), lozenge(0, 0.050, 0.080, 0.032, "pale")], 0.012)
        fins([(m, 0.20, 0.27, 0.090), ("pale", 0.25, 0.15, 0.085)], stiff)
    if r == "legendary":  # a mantle of feathers with burning quills under a rising sun
        for k in range(7):
            u = (k + 0.5) / 7
            sewn += [seam(F, [(0.5 + (u - 0.5) * q, v) for q, v in ((0.55, 0.40), (0.82, 0.56), (0.96, 0.74), (1.0, cut(u) - 0.075))], 0.013, m if k % 2 else "core")]
        sewn += stitch(F, 0.5, 0.34, [o for o in sun(0, 1.12, range(-7, 7), ())], 0.014, 0.8)
        fin = [(0.0, -0.040, 0.10, 0.23, 0.36), (0.008, -0.085, 0.13, 0.17, 0.27), (0.016, -0.125, 0.15, 0.10, 0.18)]
        for i, (y, z, a, b, c) in enumerate(fin):
            stiff += both(lambda s: [xf(W.plate([(0, z), (a * 0.7, z + 0.012), (0.20, z + b * 0.55), (0.24 + 0.02 * i, z + c), (0.155, z + b * 0.72), (a * 0.5, z + 0.082), (0, z + 0.075)], s, 0.026, "pale" if i == 1 else m, 0.006, y), (s * 0.145, 0.150, 1.505), (14, 0, -s * 26))])
    return sewn, stiff, info


# ------------------------------------------------------------------ mail

class dyed:
    """Builds parts of hero.py in other materials."""
    def __init__(self, **swap): self.swap = swap

    def __enter__(self):
        self.kept = {k: MATS[k] for k in self.swap}
        MATS.update({k: MATS[v] for k, v in self.swap.items()})

    def __exit__(self, *_): MATS.update(self.kept)


def shoulder(s, size, lames, mat, top, trim, stone=None, flare=0.018):
    """Overlapping shoulder plates. lames: (from, to) in degrees out from the crown, lowest first."""
    n = "L" if s > 0 else "R"
    c = AT["pad" + n] + Vector((s * 0.012, 0, -0.01))
    out = []
    for i, (t0, t1) in enumerate(lames):
        last = i == len(lames) - 1

        def lame(u, v, t0=t0, t1=t1, R=0.114 + 0.010 * i):
            ph, th = math.radians(-76 + 152 * u), math.radians(t0 + (t1 - t0) * v)
            q = (R + flare * v ** 2.5 + 0.012 * math.exp(-(math.degrees(ph) / 13) ** 2)) * size
            return (c.x + s * q * math.sin(th) * (0.35 + 0.65 * math.cos(ph)) * 1.04, c.y + q * 1.02 * math.sin(ph), c.z + q * math.cos(th) * (0.25 + 0.75 * math.cos(ph)))
        S = (lambda u, v, f=lame: f(1 - u, v)) if s > 0 else lame
        p = plate(S, 14, 8 if last else 4, 0.012, top if last else mat, trim, 0.0095 if last else 0.007, sides="LRTB" if last else "LRB")
        if last and stone:
            q = Vector(lame(0.5, 0.45))
            o = (q - c).normalized()
            t = Vector((0, 0, 1)).rotation_difference(o).to_matrix().to_4x4()
            t.translation = q + o * 0.004
            for part in (cyl(0.032 * size, 0.018, trim or mat, 8, 0.004), cyl(0.020 * size, 0.028, stone, 8, 0.004)):
                part.data.transform(t)
                p.append(part)
        k = 0.0 if last else (0.5 if i == 0 else 0.25)
        out += skin(p, lambda q, k=k: {"pad" + n: 1 - k, "arm" + n: k}, ORDER)
    return out, c


def on_pad(s, c, objs, loc, rot):
    for o in objs:
        xf(o, (c.x + s * loc[0], c.y + loc[1], c.z + loc[2]), (rot[0], s * rot[1], s * rot[2]))
    return skin(objs, "padL" if s > 0 else "padR", ORDER)


def breast(z0, z1, th, grow, metal, trim, keel=0.022, r=0.008):
    return plate(round_plate(z0, z1, th, grow, keel=keel, dip=0.035, lift=0.055, mid=0.008), 22, 12, 0.012, metal, trim, r)


def line(pts, t, mat, grow=0.030):
    """Raised cord on the breast; pts are (height, degrees from the front)."""
    return tube([Vector(body_at(z, a, grow, 0.018)) for z, a in pts], t, mat, 6, subdiv=2)


def waist(metal, trim, plates=3):
    p = []
    for z0, z1, g in ((1.005, 1.075, 0.014), (1.055, 1.13, 0.020), (1.11, 1.19, 0.024))[:plates]:
        p += plate(round_plate(z0, z1, 66, g, keel=0.008, dip=0.018), 16, 3, 0.008, metal, trim, 0.0055, sides="B")
    return skin(p, along(("hips", None, 0), ("spine", 1.05, 0.1), ("chest", 1.17, 0.1))(lambda q: q.z), ORDER)


def mail(r):
    m, metal = METAL[r], dict(common="iron", magic="steel", rare="pale", legendary="pale")[r]
    front = float(body_at(1.355, 0, 0.018, 0.022)[1])
    face = lambda objs, z=1.350, y=0.0: [xf(o, (0, front - 0.012 + y, z)) for o in objs]
    limbs = dict(common=dict(steel="iron", ivory="leather", gold="black"), magic=dict(steel="steel", ivory="bluecloth", gold="bronze"),
                 rare=dict(steel="pale", ivory="violet", gold="gold"), legendary=dict(steel="gold", ivory="pale", gold="gold"))[r]
    with dyed(**limbs):
        p = H.cuisse(1) + H.cuisse(-1) + H.hand(1)[1] + H.hand(-1)[1]
    chest = breast(1.155, 1.475, 84, 0.018, metal, "black" if r == "common" else m)
    if r == "common":  # bolted iron, leather over the shoulders
        chest += [line([(1.43, 0), (1.32, 0), (1.17, 0)], 0.013, "black")]
        chest += [xf(cyl(0.013, 0.020, "black", 8, 0.004), body_at(z, a, 0.026), (90, 0, a)) for z in (1.40, 1.30, 1.20) for a in (-44, 44)]
        chest += both(lambda s: [line([(1.47, s * 62), (1.36, s * 30), (1.24, s * 8)], 0.016, "leather", 0.026)])
        p += waist("leather", "black", 3)
        for s in (1, -1):
            p += shoulder(s, 1.16, [(54, 100), (-30, 64)], "leather", "iron", "black")[0]
    if r == "magic":  # smooth steel, one bronze curve to each side of a stone
        chest += both(lambda s: [line([(1.205, 0), (1.265, s * 26), (1.350, s * 52), (1.450, s * 66)], [0.013, 0.013, 0.011, 0.006], m)])
        chest += face([lozenge(0, 0.044, 0.068, 0.052, "core"), lozenge(0, 0.066, 0.096, 0.034, m)])
        p += waist(metal, m)
        for s in (1, -1):
            q, c = shoulder(s, 1.42 if s > 0 else 1.28, [(66, 112), (-40, 78)], metal, "blue", m, "core", 0.026)
            p += q
    if r == "rare":  # lit slits under chevrons, hooks climbing each shoulder
        for k in range(2):
            z = 1.235 + 0.075 * k
            chest += both(lambda s: [line([(z, s * 4), (z + 0.045, s * 30), (z + 0.110, s * 62)], [0.013, 0.013, 0.006], m), line([(z - 0.027, s * 6), (z + 0.017, s * 32), (z + 0.075, s * 60)], [0.005, 0.012, 0.005], "core")])
        chest += face([lozenge(0, 0.034, 0.058, 0.060, "core"), lozenge(0, 0.054, 0.084, 0.042, m)], 1.395)
        p += waist(metal, m)
        for s in (1, -1):
            q, c = shoulder(s, 1.40 if s > 0 else 1.22, [(82, 122), (44, 92), (-36, 56)], metal, "violet", m, "core", 0.022)
            p += q
            for k in range(3):
                g = 1.0 if s > 0 else 0.80
                hook = W.plate([(0, 0), (0.075 * g, 0.010), (0.135 * g, 0.080 * g), (0.150 * g, 0.205 * g), (0.085 * g, 0.115 * g), (0, 0.070 * g)], s, 0.030, m if k != 1 else "pale", 0.006)
                p += on_pad(s, c, [hook], ((0.045 + 0.040 * k) * g, 0.020 + 0.012 * k, (0.125 - 0.060 * k) * g), (0, 0, -14))
    if r == "legendary":  # the sun on the breast, wings of light at the shoulders
        chest += both(lambda s: [line([(1.20, s * 7), (1.25, s * 34), (1.335, s * 58), (1.43, s * 72)], [0.011, 0.014, 0.012, 0.006], "core"), line([(1.228, s * 5), (1.285, s * 31), (1.37, s * 55), (1.455, s * 66)], [0.009, 0.011, 0.010, 0.005], m)])
        chest += face(sun(0, 0.98, range(-7, 7), ()), 1.335, -0.006)
        p += waist(metal, m)
        for s in (1, -1):
            g = 1.0 if s > 0 else 0.78
            q, c = shoulder(s, 1.44 if s > 0 else 1.26, [(84, 124), (46, 94), (-38, 58)], "pale", m, m, "core", 0.022)
            p += q
            for i, (x, z, a, b, w) in enumerate(((0.030, 0.105, 0.25, 0.36, m), (0.060, 0.045, 0.30, 0.25, "pale"), (0.085, -0.020, 0.30, 0.12, m))):
                f = feather(a * g, b * g, 0.115 * g, s, w)
                p += on_pad(s, c, [f], (x * g, 0.030 + 0.010 * i, z * g), (4, 0, 14))
    p += skin(chest, "chest", ORDER)
    # coat tails and tabard repeat the dye low on the figure, where the camera sees them best
    coat, trim = dict(common=("wool", "leather"), magic=("bluecloth", m), rare=("violetcloth", m), legendary=("ivory", m))[r]
    sheets, infos = {}, {}
    H.CLOTH.clear()
    for s, n in ((1, "tailL"), (-1, "tailR")):
        sheets[n] = [H.tails(s, coat, trim)]
        infos[n] = H.CLOTH[n]
    F = H.tabard_shape()
    cut = dict(common=lambda u: 0.88, magic=lambda u: 1 - 0.22 * abs(2 * u - 1) ** 1.6, rare=lambda u: 1 - 0.30 * abs(2 * u - 1), legendary=lambda u: 1 - 0.34 * abs(2 * u - 1))[r]
    ob, infos["tabard"] = sheet(F, 4, 6, cut, 0.014, CLOTH[r], trim, "lining", 10, 10, side=0.12, edge=0.07)
    infos["tabard"]["bone"] = "hips"
    sheets["tabard"] = [ob]
    if r == "magic":
        sheets["tabard"] += stitch(F, 0.5, 0.60, [lozenge(0, 0.022, 0.036, 0.034, "core"), lozenge(0, 0.034, 0.052, 0.022, m)], 0.008)
    if r == "rare":
        sheets["tabard"] += [seam(F, [(0.5, 0.12), (0.5, 0.40), (0.5, 0.70)], 0.009, m)] + stitch(F, 0.5, 0.78, [lozenge(0, 0.022, 0.044, 0.036, "core"), lozenge(0, 0.034, 0.062, 0.022, m)], 0.008)
    if r == "legendary":
        sheets["tabard"] += stitch(F, 0.5, 0.52, sun(0, 0.42, range(-7, 7), ()), 0.010, 0.5) + [seam(F, [(0.5, 0.68), (0.5, 0.78), (0.5, 0.88)], 0.010, "core")]
    return p, sheets, infos


# ------------------------------------------------------------------ charms

def charm(kind, r):
    """Hangs from the origin on a short strap."""
    k = dict(lantern=0.52, acorn=0.42, leaf=0.42)[kind]
    parts = wear.KINDS[kind](r)
    top = max(v.co.z for o in parts for v in o.data.vertices)
    for o in parts:
        o.data.transform(Matrix.Translation((0, 0, -0.085)) @ Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -top)))
    m = "black" if r == "common" else METAL[r]
    parts += [tube([(0, 0, 0.004), (0, 0, -0.045), (0, 0, -0.100)], 0.009, "leather", 6), xf(wear.ring(0.020, 0.006, m, 0.0), (0, 0, -0.088)), cyl(0.017, 0.022, m, 8, 0.004, loc=(0, 0, -0.012))]
    return parts


# ------------------------------------------------------------------ build

def build(name):
    """Objects of one look, and the rest shapes of its sheets."""
    kind, r = name.split("-")
    if kind == "cloak":
        sewn, stiff, info = cloak(r)
        return [group("cape", sewn), group("shell", skin(stiff, "chest", ORDER), (3, 0, 0))], {"cape": info}
    if kind == "mail":
        shell, sheets, infos = mail(r)
        return [group("shell", shell)] + [group(n, o, (3 + 2 * i, 0, 0)) for i, (n, o) in enumerate(sheets.items())], infos
    ob = group("charm", charm(kind, r))
    wear.lighten(ob, 1500)
    return [ob], {}


def main():
    draft, prev = args()
    asked = [a for a in sys.argv[1:] if not a.startswith("--")]
    names = [f"{k}-{r}" for k in ("cloak", "mail") + CHARMS for r in RARITIES]
    names = [n for n in names if not asked or n in asked or n.split("-")[0] in asked]
    if prev:
        bare = H.build()  # each look on the hero, front and back
        MATS.update({"hero " + k: v for k, v in MATS.items()})
        wear.mats()
        worn = {n: build(n)[0] for n in names}
        root = prev.rsplit(".", 1)[0]
        for n, objs in worn.items():
            kind = n.split("-")[0]
            for o in bare:
                o.location = (0, 0, 0)
                o.hide_render = o.name == "sword" or (kind == "cloak" and o.name == "cape") or (kind == "mail" and o.name in ("plates", "tailL", "tailR", "tabard"))
            for q in worn.values():
                for o in q:
                    o.hide_render = q is not objs
                    o.location = (0.27, 0.0, 0.99) if o.name.startswith("charm") else (0, 0, 0)
            for tag, cam in (("front", (2.2, -4.6, 3.4)), ("back", (-2.0, 4.6, 3.4))):
                preview("worn", [], f"{root}_{n}_{tag}.png", cam=cam, look=(0, 0, 1.08), fov=25, res=(520, 560), spp=6)
        return
    os.makedirs(DROP, exist_ok=True)
    path = os.path.join(DROP, "cloth.json")
    rest = {}
    for n in names:
        reset()
        MATS.clear()
        mats()
        objs, infos = build(n)
        for o in objs:
            o.data.validate()
            print(n, o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
        for k, c in infos.items():
            rest[f"{n}/{k}"] = dict(bone=c["bone"], cols=c["cols"], rows=c["rows"], rest=[x for p in c["rest"] for x in (round(p[0], 4), round(p[2], 4), round(-p[1], 4))])
        bake("worn/" + n, objs, 512 if n.split("-")[0] in CHARMS else 1024, spp=10, emissive=True, margin=0.003, draft=draft, attributes=True)
    if rest:
        if os.path.exists(path):
            rest = json.load(open(path)) | rest
        json.dump(dict(sorted(rest.items())), open(path, "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
