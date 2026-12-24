"""The people of the villages: animals in clothes, on one shared skeleton, with faces that can act.

Each villager is one skinned mesh, so it is one draw call. They face -Y with their feet on z = 0, arms hanging a little away from the body.
Bones have no rest rotation. The game (src/folk/villager.ts) moves them; the joints and a few face numbers go to <name>.json.

The face is what a close-up shows, so it is made of parts that move: eyeballs, upper and lower lids, brows, a jaw and the two corners of the
mouth. Those are baked apart from the head and put back before export, or the bake would paint the shade of a closed eye onto an open one.
"""
import json

import numpy as np

import kit
from folkparts import *
from sculpt import along, skin

SIDES = (("L", 1), ("R", -1))
FACE = ("jaw", "eyeL", "eyeR", "lidL", "lidR", "lowL", "lowR", "browL", "browR")  # baked apart


def clamp01(x):
    return min(1.0, max(0.0, x))


def rig(hips, spine, chest, neck, head, arm, elbow, wrist, thigh, knee, ankle, tail=(), hand=0.10, **face):
    """Joint places in Blender axes; limbs are given for the left side. `face`: jaw, eye, brow, mouth, ear, each on the left."""
    B = {"hips": (None, hips), "spine": ("hips", spine), "chest": ("spine", chest), "neck": ("chest", neck), "head": ("neck", head), "jaw": ("head", face["jaw"])}
    for n, s in SIDES:
        m = lambda p: (p[0] * s, p[1], p[2])
        B.update({"eye" + n: ("head", m(face["eye"])), "lid" + n: ("head", m(face["eye"])), "low" + n: ("head", m(face["eye"])),
                  "brow" + n: ("head", m(face["brow"])), "mouth" + n: ("head", m(face["mouth"])), "ear" + n: ("head", m(face["ear"])), "tip" + n: ("ear" + n, m(face.get("tip", face["ear"]))),
                  "arm" + n: ("chest", m(arm)), "fore" + n: ("arm" + n, m(elbow)), "hand" + n: ("fore" + n, m(wrist)),
                  "thigh" + n: ("hips", m(thigh)), "shin" + n: ("thigh" + n, m(knee)), "foot" + n: ("shin" + n, m(ankle))})
    up = "hips"
    for i, p in enumerate(tail):
        B[f"tail{i}"] = (up, p)
        up = f"tail{i}"
    return {k: (p, V(at)) for k, (p, at) in B.items()}


class Villager:
    def __init__(self, name, bones, height, palm=0.075, grip=(0, -0.03, 0)):
        self.name, self.B, self.order, self.height, self.palm, self.grip = name, bones, list(bones), height, palm, grip
        self.still, self.apart, self.notes = [], {f: [] for f in FACE}, {}

    def at(self, bone):
        return self.B[bone][1]

    def add(self, obs, weight, lean=0.5):
        """Hangs shapes on the skeleton. `weight` is a bone, or a function from a point to shares of bones. Anything big is thinned to `lean`."""
        obs = obs if isinstance(obs, (list, tuple)) else [obs]
        for o in obs:
            if lean < 1 and sum(len(p.vertices) - 2 for p in o.data.polygons) > 240 and not (isinstance(weight, str) and weight[:3] in ("eye", "lid", "low")):
                o.modifiers.new("d", "DECIMATE").ratio = lean
                apply(o)
        skin(obs, weight, self.order)
        (self.apart[weight] if isinstance(weight, str) and weight in FACE else self.still).extend(obs)

    # ---- how cloth and fur follow the bones

    def torso(self, p):
        a = {k: self.at(k).z for k in ("spine", "chest", "neck", "head")}
        w = along(("hips", None, 0), ("spine", a["spine"], 0.12), ("chest", a["chest"], 0.14), ("neck", a["neck"] + 0.02, 0.07))(lambda q: q.z)(p)
        for n, s in SIDES:  # shoulders
            sh = self.at("arm" + n)
            k = clamp01(1 - (V(p) - sh).length / 0.16) * 0.45
            if k > 0:
                w = {b: v * (1 - k) for b, v in w.items()}
                w["arm" + n] = k
        return w

    def limb(self, n):
        """Sleeves and arms: chest, upper arm, forearm, hand."""
        A, E, H = self.at("arm" + n), self.at("fore" + n), self.at("hand" + n)
        d1, d2 = (E - A), (H - E)
        l1, l2 = d1.length, d2.length
        d1, d2 = d1 / l1, d2 / l2

        def f(p):
            p = V(p)
            a = smooth((p - A).dot(d1) / 0.10 + 0.55)
            e = smooth(((p - E).dot((d1 + d2).normalized())) / 0.09 + 0.5)
            h = smooth(((p - H).dot(d2)) / 0.045 + 0.5)
            return {"chest": 1 - a, "arm" + n: a * (1 - e), "fore" + n: a * e * (1 - h), "hand" + n: a * e * h}
        return f

    def leg(self, n):
        T, K, F = self.at("thigh" + n), self.at("shin" + n), self.at("foot" + n)

        def f(p):
            t = smooth((T.z - p.z) / 0.12 + 0.55)
            k = smooth((K.z - p.z) / 0.10 + 0.5)
            a = smooth((F.z + 0.02 - p.z) / 0.06 + 0.5)
            return {"hips": 1 - t, "thigh" + n: t * (1 - k), "shin" + n: t * k * (1 - a), "foot" + n: t * k * a}
        return f

    def trousers(self, p):
        n = "L" if p.x > 0 else "R"
        w = self.leg(n)(p)
        k = clamp01(1 - abs(p.x) / 0.06) * 0.5 * clamp01((p.z - self.at("shinL").z) / 0.1)
        w = {b: v * (1 - k) for b, v in w.items()}
        w["hips"] = w.get("hips", 0) + k
        return w

    def skirt(self, full=0.8):
        """A skirt hangs from the hips and is carried by whichever leg is under it, more so towards the hem."""
        top, low = self.at("thighL").z, self.at("shinL").z

        def f(p):
            k = smooth((top + 0.05 - p.z) / max(0.12, top - low)) * full
            side = clamp01(0.5 + p.x / 0.26)
            w = self.torso(p) if p.z > top else {"hips": 1.0}
            w = {b: v * (1 - k) for b, v in w.items()}
            for n, s in (("L", side), ("R", 1 - side)):
                shin = (0.85 if full >= 0.8 else 0.45) * smooth((low + 0.03 - p.z) / 0.12 + 0.3)  # a long skirt hangs from the knees when its wearer sits
                w["thigh" + n] = w.get("thigh" + n, 0) + k * s * (1 - shin)
                w["shin" + n] = k * s * shin
            return w
        return f

    def tail(self, p):
        """Along the tail's own joints, blended between the two nearest."""
        J = [k for k in self.order if k.startswith("tail")]
        pts = [self.at(k) for k in J]
        best, w = 1e9, {}
        ends = pts[1:] + [pts[-1] * 2 - pts[-2]]
        for i, (a, b) in enumerate(zip(pts, ends)):
            d = b - a
            t = clamp01((V(p) - a).dot(d) / d.length_squared)
            q = (a + d * t - V(p)).length
            if q < best:
                best = q
                up = J[i - 1] if i else "hips"
                nxt = J[min(i + 1, len(J) - 1)]
                w = {J[i]: 1.0}
                if t < 0.4:
                    w = {J[i]: 0.5 + t / 0.8, up: 0.5 - t / 0.8}
                elif t > 0.6 and nxt != J[i]:
                    w = {J[i]: 0.5 + (1 - t) / 0.8, nxt: 0.5 - (1 - t) / 0.8}
        return w

    def ear(self, n):
        a, b = self.at("ear" + n), self.at("tip" + n)
        d = b - a
        L = max(d.length, 1e-3)

        def f(p):
            t = (V(p) - a).dot(d) / (L * L) if d.length > 1e-3 else 0
            e = smooth(t / 0.3 + 0.5) if d.length > 1e-3 else smooth((p.z - a.z) / 0.05 + 0.5)
            k = smooth((t - 1) / 0.4 + 0.5) if d.length > 1e-3 else 0
            return {"head": 1 - e, "ear" + n: e * (1 - k), "tip" + n: e * k}
        return f

    def face(self, p):
        """Head fur, with the cheeks following the corners of the mouth a little."""
        w = {"head": 1.0}
        k = 1 - smooth((V(p).z - self.at("head").z) / 0.05 + 0.6)
        if k > 0:
            w = {"head": 1 - k, "neck": k}
        for n, s in SIDES:
            c = 0.96 * smooth(1.12 - (V(p) - self.at("mouth" + n)).length / 0.085)  # all of it at the corner itself, so the line of the mouth stays on the fur
            if c > 0.01:
                w = {b: v * (1 - c) for b, v in w.items()}
                w["mouth" + n] = c
        return w

    def squat(self, z, by):
        """Shortens everything below height z by `by`, for legs that came out too long; what is above moves down whole."""
        f = lambda h: h - by if h > z else h * (z - by) / z
        for o in self.still + [o for a in self.apart.values() for o in a]:
            for q in o.data.vertices:
                q.co.z = f(q.co.z)
            o.data.update()
        for k, (p, at) in self.B.items():
            self.B[k] = (p, V((at.x, at.y, f(at.z))))
        self.height -= by

    # ---- parts of a face

    def eyes(self, r, d, iris, lid, seam, white="white", size=0.70, lash=False):
        """Round eyes that look along d. Lids are half shells over the ball, closed when their rims meet."""
        self.notes["eye"] = r
        for n, s in SIDES:
            e, v = self.at("eye" + n), V((d[0] * s, d[1], d[2])).normalized()
            p = [ball(e, r, white, sides=22)]
            for rad, mat, off in ((size, iris, 0.0), (size * 0.62, "pupil", 0.018)):
                k = bowl(r * (1.012 + off), rad, mat)
                p.append(aim(k, e, v))
            p.append(aim(ball((0, 0, 0), (r * 0.17, r * 0.17, r * 0.05), "white", sides=10), e + v * r * 1.03 + V((-0.27 * r, 0, 0.30 * r)), v))
            self.add(p, "eye" + n)
            for bone, up in (("lid" + n, 1), ("low" + n, -1)):
                o = half_shell(r * 1.10, r * 1.045, up, lid)
                xf(o, e)
                rim = tube([e + V((math.sin(a) * r * 1.085, -math.cos(a) * r * 1.085, 0)) for a in [math.radians(x) for x in range(-86, 87, 14)]], r * (0.075 if up > 0 else 0.05), seam if up > 0 else lid, 6, subdiv=1)
                q = [o, rim]
                if lash and up > 0:
                    for a in (38, 58, 78):
                        a = math.radians(a) * s
                        o_ = e + V((math.sin(a) * r * 1.09, -math.cos(a) * r * 1.09, 0))
                        q.append(spike([o_, o_ + V((math.sin(a) * r * 0.25, -math.cos(a) * r * 0.32, 0.02 * r)), o_ + V((math.sin(a) * r * 0.55, -math.cos(a) * r * 0.40, r * 0.22))], r * 0.075, seam, 5))
                self.add(q, bone)

    def mouth(self, nose, lip, mat, thick=0.008, sag=0.012, skin=None):
        """A line from under the nose to a centre `lip`, and out to both corners, which can lift and drop. It is laid on `skin`, or fur would swallow it."""
        def on(p):
            if not skin:
                return p
            _, q, d, _ = skin.closest_point_on_mesh(p)
            return q + d * thick * 0.35
        self.add(tube([nose, (V(nose) + V(lip)) / 2, lip], thick * 0.9, mat, 6, subdiv=2), "head")
        for n, s in SIDES:
            c = on(self.at("mouth" + n))
            self.B["mouth" + n] = ("head", c)
            l = V(lip)
            bow = lambda t: on(l.lerp(c, t) + V((0, 0, -sag * 4 * t * (1 - t))))
            t = tube([l, bow(0.25), bow(0.5), bow(0.75), c, on(c + (c - bow(0.75)).normalized() * 0.014)], [thick, thick * 1.1, thick * 1.1, thick * 1.05, thick * 0.9, thick * 0.4], mat, 7, subdiv=2)
            span = (c - l).length
            self.add(t, lambda q, n=n, l=l, span=span: {"head": 1 - smooth((V(q) - l).length / span), "mouth" + n: smooth((V(q) - l).length / span)})

    # ---- out

    def write(self, paints=None):
        g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
        js = dict(name=self.name, height=self.height, palm=self.palm, grip=g(self.grip), **self.notes,
                  bones=[dict(name=k, parent=p, at=g(at - (self.at(p) if p else V((0, 0, 0))))) for k, (p, at) in self.B.items()])
        with open(os.path.join(kit.OUT, self.name + ".json"), "w") as f:
            json.dump(js, f, separators=(",", ":"))

    closer = None  # which paints get more of the picture: see bake() in kit.py

    def finish(self, res=1536, look=None, fov=24):
        """Bakes it, or renders it with --preview=FILE [--turn=DEGREES] [--rise=METRES] [--face] [--open=0..1]."""
        draft, prev = args()
        if "--grey" in sys.argv:
            return self
        body = group("body", self.still)
        unweb(body)
        parts = [body] + [group(n, obs) for n, obs in self.apart.items() if obs]
        print(self.name, sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons), "tris", len(body.data.vertices), "verts")
        if prev:
            num = lambda k, d: next((float(x.split("=")[1]) for x in sys.argv if x.startswith(f"--{k}=")), d)
            for o in parts[1:]:  # open the eyes as the game does at rest
                c = self.at(o.name)
                a = {"lid": -31, "low": 32, "jaw": -num("jaw", 0)}.get(o.name.rstrip("LR") if o.name != "jaw" else "jaw", 0)
                o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(a), 4, "X") @ Matrix.Translation(-c))
            a, h = math.radians(num("turn", 25)), look or self.height * 0.5
            if "--face" in sys.argv:
                h, d, fov = self.at("head").z + 0.13, 3.0, 16
            else:
                d = 6
            return preview(self.name, parts, prev, cam=(d * math.sin(a), -d * math.cos(a), h + num("rise", 2.4 if d == 6 else 0.5)), look=(0, 0, h), fov=fov, res=(700, 700), spp=6)
        for i, o in enumerate(parts[1:]):
            c = self.at(o.name)
            o.data.transform(Matrix.Translation(-c))
            o.location = (3 + i * 0.6, 0, 0)

        def back(_):
            for o in parts[1:]:
                o.data.transform(Matrix.Translation(self.at(o.name)))
                o.location = (0, 0, 0)
            whole = group("body", parts)
            whole.select_set(True)
            while whole.data.color_attributes:  # they are in the picture now
                whole.data.color_attributes.remove(whole.data.color_attributes[0])
            for kind in ("color", "orm"):
                bleed(bpy.data.images[f"{self.name}_{kind}"])
            im = bpy.data.images[self.name + "_orm"]
            im.scale(res // 2, res // 2)
            im.pack()
        os.makedirs(kit.OUT, exist_ok=True)
        self.write()
        bake(self.name, parts, res, spp=8, emissive=False, draft=draft, attributes=True, settle=back, closer=self.closer)
        smaller_relief(os.path.join(kit.OUT, self.name + ".glb"), res * 3 // 4)


def unweb(body):
    """Trouser legs that touch are one skin once they are smoothed together, and it would stretch between them at every step. This cuts them apart."""
    names, sides = [g.name for g in body.vertex_groups], []
    for v in body.data.vertices:
        share = {"L": 0.0, "R": 0.0}
        for g in v.groups:
            if names[g.group][:-1] in ("thigh", "shin", "foot"):
                share[names[g.group][-1]] += g.weight
        sides.append(next((n for n, w in share.items() if w > 0.65), ""))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if {"L", "R"} <= {sides[v.index] for v in f.verts}], context="FACES_ONLY")
    bm.to_mesh(body.data)
    bm.free()


def smaller_relief(path, wide):
    """Saves a model's relief and roughness smaller than its colours. With so many people that is 6 MB of the download, and even a portrait doesn't show it."""
    import io
    import struct
    from PIL import Image
    d = open(path, "rb").read()
    n = struct.unpack_from("<I", d, 12)[0]
    js, blob = json.loads(d[20:20 + n]), d[28 + n:]
    source = lambda t: next(iter(js["textures"][t["index"]]["extensions"].values()))["source"] if "extensions" in js["textures"][t["index"]] else js["textures"][t["index"]]["source"]
    size = {}
    for m in js["materials"]:
        size[js["images"][source(m["normalTexture"])]["bufferView"]] = (wide, 84)
        size[js["images"][source(m["pbrMetallicRoughness"]["metallicRoughnessTexture"])]["bufferView"]] = (wide * 2 // 3, 80)
    out = b""
    for i, v in enumerate(js["bufferViews"]):
        b = blob[v.get("byteOffset", 0):][:v["byteLength"]]
        if i in size:
            im, (w, q) = Image.open(io.BytesIO(b)).convert("RGB"), size[i]
            f = io.BytesIO()
            im.resize((min(w, im.width),) * 2, Image.LANCZOS).save(f, "WEBP", quality=q, method=5)
            b = min(f.getvalue(), b, key=len)
        v["byteOffset"], v["byteLength"] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    js["buffers"][0]["byteLength"] = len(out)
    t = json.dumps(js, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    with open(path, "wb") as f:
        f.write(b"glTF" + struct.pack("<II", 2, 28 + len(t) + len(out)) + struct.pack("<I", len(t)) + b"JSON" + t + struct.pack("<I", len(out)) + b"BIN\0" + out)


def bleed(im):
    """Fills the empty places of an atlas with the nearest paint. Left black, they would shine through at every edge once the picture is made smaller."""
    from scipy.ndimage import distance_transform_edt
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    empty = px[..., :3].max(2) < 1e-4
    px = px[tuple(distance_transform_edt(empty, return_distances=False, return_indices=True))]
    im.pixels.foreach_set(px.ravel())
    im.update()
    im.pack()


_fur, _cloth = fur, cloth


def fur(*a, **k):
    _fur(*a, **{"calm": 0.6, "bump": 0.22, **k})


def cloth(*a, **k):
    """One broad change from dark to light and no smears, so a figure reads as a few clear shapes: detail belongs to the face and hands."""
    _cloth(*a, **{"calm": 0.9, "bump": 0.06, "rise": (0.1, 1.35, 0.30), **k})


kit.OUT = os.path.join(ROOT, "public", "models", "folk")


def smooth(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def bowl(r, size, mat, rings=5, sides=20):
    """Round patch of a sphere of radius r around +Z, `size` times r wide."""
    bm = bmesh.new()
    top = bm.verts.new((0, 0, r))
    a1 = math.asin(min(0.99, size))
    rows = [[bm.verts.new((r * math.sin(a1 * i / rings) * math.cos(TAU * k / sides), r * math.sin(a1 * i / rings) * math.sin(TAU * k / sides), r * math.cos(a1 * i / rings))) for k in range(sides)] for i in range(1, rings + 1)]
    for k in range(sides):
        bm.faces.new((top, rows[0][k], rows[0][(k + 1) % sides]))
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
    return outward(_done(bm, mat))


def half_shell(r, inner, up, mat, sides=20, rings=6):
    """Half a sphere standing on (or hanging from) z = 0, with a thin rim: an eyelid."""
    bm = bmesh.new()
    pole = bm.verts.new((0, 0, r * up))
    rows = [[bm.verts.new((r * math.sin(a) * math.cos(TAU * k / sides), r * math.sin(a) * math.sin(TAU * k / sides), r * math.cos(a) * up)) for k in range(sides)] for a in [math.pi / 2 * i / rings for i in range(1, rings + 1)]]
    rows.append([bm.verts.new((inner * math.cos(TAU * k / sides), inner * math.sin(TAU * k / sides), 0)) for k in range(sides)])
    for k in range(sides):
        j = (k + 1) % sides
        bm.faces.new((pole, rows[0][k], rows[0][j]))
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[k], b[k], b[j], a[j]))
    return outward(_done(bm, mat))


def _done(bm, mat):
    return kit._finish(bm, "shell", mat, 0, 0)


def outward(ob):
    if sum(p.normal.dot(p.center) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return ob


def marks(mat, col, blobs, ragged=0.35, soft=0.10, scale=26, light=None):
    """Paints markings onto a finished paint: a union of ellipsoids (centre, radii[, turn about x in degrees]), mirrored left to right, with a furry border."""
    m = MATS[mat]
    g = G.__new__(G)
    g.t = m.node_tree
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    s = g.n("ShaderNodeSeparateXYZ", {0: co})
    p = g.n("ShaderNodeCombineXYZ", {0: g.m("ABSOLUTE", s.outputs[0]), 1: s.outputs[1], 2: s.outputs[2]}).outputs[0]
    near = 9.0
    for b in blobs:
        c, r, rot = b[0], b[1], b[2] if len(b) > 2 else 0
        q = g.n("ShaderNodeVectorMath", {0: p, 1: c}, operation="SUBTRACT").outputs[0]
        if rot:
            q = g.n("ShaderNodeVectorRotate", {"Vector": q, "Angle": math.radians(rot)}, rotation_type="X_AXIS").outputs[0]
        q = g.n("ShaderNodeVectorMath", {0: q, 1: r}, operation="DIVIDE").outputs[0]
        near = g.m("MINIMUM", near, g.n("ShaderNodeVectorMath", {0: q}, operation="LENGTH").outputs[1])
    fur_ = g.noise(g.scale(co, (1.6, 1.6, 0.5)), scale, 3, 0.6)
    k = g.rng(g.m("ADD", near, g.m("MULTIPLY", g.m("SUBTRACT", fur_, 0.5), ragged)), 1 + soft, 1 - soft)
    r = m.node_tree.nodes["R_color"]
    old = r.inputs[0].links[0].from_socket
    grey = g.noise(g.scale(co, (1.5, 1.5, 0.35)), 18, 3)
    ink = g.mix(g.rng(grey, 0.3, 0.7), srgb(col), srgb(light or col))
    ao = g.n("ShaderNodeAmbientOcclusion", {"Distance": 0.10}, samples=8).outputs["AO"]
    ink = g.mix(g.m("MULTIPLY", g.rng(ao, 0.8, 0.2), 0.6), ink, srgb("#2a1a24"))
    g.put(r.inputs[0], g.mix(k, old, ink))


def paw(h, d, up, s, mat, size=1.0, claw=None, fingers=3):
    """A soft hand: palm, short fingers and a thumb. `d` is where the fingers point, `up` the back of the hand, `s` the side."""
    h, d, up = V(h), V(d).normalized(), V(up).normalized()
    side = d.cross(up).normalized()
    up = side.cross(d).normalized()
    z = size
    fr = Matrix((side, d, up)).transposed().to_4x4()
    pm = ball((0, 0, 0), (0.052 * z, 0.056 * z, 0.034 * z), mat)
    pm.data.transform(Matrix.Translation(h + d * 0.045 * z) @ fr)
    parts, extra = [pm, ball(h, 0.036 * z, mat)], []
    for k in range(fingers):
        o = (k - (fingers - 1) / 2) * (0.078 / fingers) * z * 1.12
        a = h + d * 0.075 * z + side * o
        b = a + d * 0.042 * z + side * o * 0.25 - up * 0.010 * z
        parts.append(tube([a, (a + b) / 2, b], [0.0215 * z, 0.022 * z, 0.017 * z], mat, 8, subdiv=2))
        if claw:
            extra.append(spike([b - up * 0.002, b + d * 0.018 * z, b + d * 0.034 * z - up * 0.010 * z], 0.009 * z, claw, 6))
    inner = side * (-s if side.x * s > 0 else s)  # the thumb is on the body's side
    inner = -side if side.x * s > 0 else side
    t = h + d * 0.022 * z + inner * 0.040 * z
    parts.append(tube([t, t + inner * 0.026 * z + d * 0.022 * z - up * 0.010 * z, t + inner * 0.034 * z + d * 0.048 * z - up * 0.018 * z], [0.020 * z, 0.020 * z, 0.015 * z], mat, 8, subdiv=2))
    return melt(parts, 0.0085 * z, 3, 0.30), extra


def kerchief(c, r, mat, x=0.74, a0=78, a1=205, thick=0.014):
    """Cloth over the crown and down the nape, from in front of the ears; `r` are the half sizes of the head."""
    def f(a, b):
        t, q = (2 * a - 1) * x, math.radians(a0 + (a1 - a0) * b)
        k = math.sqrt(1 - t * t)
        g = 1 + 0.05 * max(0, b - 0.6) * math.sin(a * 22)
        return V(c) + V((r[0] * t * g, -math.cos(q) * k * r[1] * g, math.sin(q) * k * r[2] * g))
    return sheet(f, 16, 12, mat, thick)


def scarf(at, rx, ry, thick, mat, tilt=8, folds=5, n=30):
    """A knitted roll round the neck."""
    pts = [V((math.sin(TAU * k / n) * rx, math.cos(TAU * k / n) * ry, 0.010 * math.sin(TAU * k / n * 3))) for k in range(n + 1)]
    o = tube(pts, thick, mat, 12, ridges=folds, ridge=0.10, twist=0.5, subdiv=2, cap=False)
    return xf(o, at, (tilt, 0, 0))
