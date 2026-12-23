"""Health bar frame: the teleporter's red enamel, iron and brass, rendered straight to an image.

The window is left transparent; src/ui/healthbar.ts draws the liquid behind it.
One unit is 56 CSS pixels and the image is stored at twice that size.
"""
from kit import *
from kit import _finish
from machines import mats

W, H, PX = 10.4, 2.3, 112          # image size in units, pixels per unit
WIN = (-3.62, 4.12, -0.40, 0.40)   # window: left, right, bottom, top
FULL = (-3.24, 4.03)                # empty and full marks: what the end caps leave visible (see healthbar.ts)
FACE = (90, 0, 0)                  # lays a kit shape flat against the screen


def bolt(x, z, y, r=0.06):
    return cyl(r, 0.07, "brass", 6, 0.014, 2, loc=(x, y, z), rot=FACE)


def mirror(pts, up):
    return [(x, z * up) for x, z in pts][::up]


def rail(up):
    """Upper or lower lip of the window: iron bed, enamel plates, brass bead against the liquid."""
    x0, x1, _, h = WIN
    p = [prism(mirror([(x0 - .5, h), (x1 + .5, h), (x1 + .5, h + .19), (x1 - .1, h + .28), (x0 + .2, h + .28), (x0 - .5, h + .19)], up), 0.5, "iron", 0.03)]
    n = 4
    f0, f1 = FULL  # so the clasps sit at exactly 25, 50 and 75 percent
    step = (f1 - f0) / n
    for k in range(n):
        a, b = f0 + k * step + 0.07, f0 + (k + 1) * step - 0.07
        p.append(prism(mirror([(a, h + .07), (b, h + .07), (b - .07, h + .245), (a + .07, h + .245)], up), 0.34, "red", 0.035, loc=(0, -0.2, 0)))
        if k:
            x = f0 + k * step
            p.append(prism(mirror([(x - .1, h - .07), (x + .1, h - .07), (x + .075, h + .31), (x - .075, h + .31)], up), 0.3, "brass", 0.03, loc=(0, -0.32, 0)))
    p.append(prism(mirror([(x0 + .2, h - .035), (x1, h - .035), (x1, h + .04), (x0 + .2, h + .04)], up), 0.16, "brass", 0.018, loc=(0, -0.38, 0)))
    return p


def heart(s, depth, mat, y, bevel, dz=0.0):
    pts = []
    for k in range(40):
        t = TAU * k / 40
        pts.append((s * 16 * math.sin(t) ** 3 / 16, dz + s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5) / 16))
    return prism(pts, depth, mat, bevel, 3, loc=(0, y, 0))


def gem(s, y, dz=0.0):
    """Heart cut like a jewel: girdle, sloped crown facets, flat table."""
    bm = bmesh.new()
    rows = []
    for k_s, dy in ((1.0, 0.0), (0.93, -0.07), (0.56, -0.24)):
        row = []
        for k in range(18):
            t = TAU * k / 18
            x = 16 * math.sin(t) ** 3 / 16
            z = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5) / 16
            if k == 0:
                z -= 0.05 * (1 - k_s)
            row.append(bm.verts.new((s * k_s * x, y + dy, dz + s * (k_s * z))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(18):
            q = (k + 1) % 18
            bm.faces.new((a[k], b[k], b[q]))
            bm.faces.new((a[k], b[q], a[q]))
    bm.faces.new(rows[-1])
    return _finish(bm, "gem", "ruby", 0.008, 1, smooth=False)


def medallion():
    """Round housing on the left with a cut ruby heart."""
    p = [cyl(1.0, 0.5, "iron", 48, 0.05, loc=(0, 0.25, 0), rot=FACE)]
    for k in range(4):
        a = k * 90 + 45
        p.append(arc(0.70, 0.98, 0.2, 0.52, a + 6, a + 84, "red", 12, 0.07, 0.04, rot=FACE))
        m = math.radians(a)
        p.append(xf(box((0.42, 0.2, 0.62), "brass", 0.035, 2, taper=0.82), rot=(90, 0, 0)))
        xf(p[-1], (0.86 * math.cos(m), 0, 0.86 * math.sin(m)), (0, -a, 0))
        for q in (22, 68):
            b = math.radians(a + q)
            p.append(bolt(0.84 * math.cos(b), 0.84 * math.sin(b), -0.5, 0.05))
    p.append(arc(0.62, 0.73, 0.2, 0.6, 0, 360, "brass", 48, 0.02, 0.02, rot=FACE))
    p.append(cyl(0.63, 0.1, "well", 40, 0.0, loc=(0, -0.2, 0), rot=FACE))
    p.append(heart(0.49, 0.16, "brass", -0.36, 0.03))
    p.append(gem(0.41, -0.42))
    return [xf(o, (WIN[0] - 0.62, 0, 0)) for o in p]


def tail():
    """Tapered end cap with vents, echoing the generator arm."""
    x = WIN[1]
    p = [prism([(x - .02, -.66), (x + .5, -.62), (x + .98, -.2), (x + .98, .2), (x + .5, .62), (x - .02, .66)], 0.6, "iron", 0.05),
         prism([(x + .06, -.55), (x + .45, -.52), (x + .84, -.15), (x + .84, .15), (x + .45, .52), (x + .06, .55)], 0.4, "red", 0.06, loc=(0, -0.28, 0)),
         prism([(x - .09, -.72), (x + .07, -.72), (x + .07, .72), (x - .09, .72)], 0.44, "brass", 0.035, loc=(0, -0.32, 0))]
    for k in range(3):
        p.append(prism([(x + .2 + k * .16, -.24 + k * .04), (x + .28 + k * .16, -.24 + k * .04), (x + .28 + k * .16, .24 - k * .04), (x + .2 + k * .16, .24 - k * .04)], 0.1, "iron", 0.012, loc=(0, -0.5, 0)))
    return p + [bolt(x + .3, .4, -0.47), bolt(x + .3, -.4, -0.47)]


def render(path, spp):
    for mat in MATS.values():
        t = mat.node_tree
        g = G.__new__(G)
        g.t = t
        sp = g.n("ShaderNodeSeparateColor", {0: t.nodes["R_orm"].outputs[0]})
        nrm = t.nodes["BAKE_DIFF"].inputs["Normal"].links[0].from_socket
        gem = mat.name == "ruby"
        b = g.n("ShaderNodeBsdfPrincipled", {"Base Color": t.nodes["R_color"].outputs[0], "Normal": nrm,
                                             "Roughness": 0.12 if gem else sp.outputs[1], "Metallic": sp.outputs[2],
                                             "Emission Color": t.nodes["R_emit"].outputs[0]})
        b.inputs["Emission Strength"].default_value = mat["emit_power"] if gem else 0
        t.links.new(b.outputs[0], t.nodes["OUT"].inputs[0])
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.location, cam.rotation_euler = (0, -20, 0), (math.radians(90), 0, 0)
    cam.data.type, cam.data.ortho_scale = "ORTHO", W
    sc.camera = cam

    def light(kind, loc, energy, color, size):
        o = bpy.data.objects.new(kind, bpy.data.lights.new(kind, kind))
        o.data.energy, o.data.color = energy, color
        setattr(o.data, "angle" if kind == "SUN" else "size", size)
        o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    light("SUN", (5, -7, 9), 3.6, (1, .80, .58), 0.12)           # same amber sun, upper right
    light("AREA", (-7, -5, 1), 260, (.55, .5, 1), 5)             # violet fill
    light("AREA", (0, -6, 7), 420, (1, .86, .7), 6)              # broad reflection for the metal
    sc.world.use_nodes = True
    nt = sc.world.node_tree
    bg = nt.nodes.get("Background") or nt.nodes.new("ShaderNodeBackground")
    ow = next((n for n in nt.nodes if n.type == "OUTPUT_WORLD"), None) or nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs[0], ow.inputs[0])
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.42, .38, .55, 1), 0.7
    r = sc.render
    r.film_transparent = True
    r.resolution_x, r.resolution_y = round(W * PX), round(H * PX)
    sc.cycles.samples, sc.cycles.use_denoising = spp, True
    sc.view_settings.view_transform = "Standard"
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.quality = "WEBP", "RGBA", 92
    r.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    draft, path = args()
    reset()
    mats()
    # deeper enamel than the world machinery, so the liquid stays the brightest red on screen
    paint("red", dark="#3d141c", mid="#6d2529", light="#94423a", edge="#e2a184", cavity="#1c0a16",
          wear=0.95, wear_r=0.03, bump=0.18, ao_dist=0.25, scale=2.2, rough=0.42, metal=0.2, worn_metal=0.6)
    paint("well", dark="#1a0d18", mid="#2a1522", light="#3a1c2a", bump=0.1, wear=0)
    paint("ruby", dark="#5c0614", mid="#b5142a", light="#e8403f", edge="#ffd0b8", wear=0.7, wear_r=0.04, bump=0.03,
          ao_dist=0.1, emit="#e01830", emit_power=0.12)
    rail(1), rail(-1), medallion(), tail()
    out = path or os.path.join(ROOT, "public", "ui", "health-frame.webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    render(out, 16 if draft else 64)
    print("rendered", out, os.path.getsize(out) // 1024, "KB")
