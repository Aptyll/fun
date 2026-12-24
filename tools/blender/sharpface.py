"""Adult heads carved in planes: brow, cheekbone, nose, jaw and chin are flat facets with a firm edge between them, eyes at natural size under a real lid.

Same measures and same moving parts as `Face` in face.py (head height 1, eyes at z = 0, chin at -0.5, looking along -Y), so everything that acts with a face works on this one too.
"""
from face import *


def cut_by(k, *planes):
    """A convex block between planes, each given by its outward direction and a point on it; the edges are rounded by about `k`."""
    N = np.array([p[0] for p in planes], float)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    D = np.array([n @ np.array(p[1], float) for n, p in zip(N, planes)])

    def f(p):
        d = p @ N.T - D
        m = d.max(1)
        return m + k * np.log(np.exp((d - m[:, None]) / k).sum(1)) - k * 0.55
    return f


class SharpFace(Face):
    base = {**Face.base, **dict(
        eye_r=0.060, eye_x=0.140, eye_y=-0.268, up=17.5, low=14.0, wide=56.0, slant=4.0, iris=40, socket=0.034,
        jaw=0.254, jaw_z=-0.322, chin_w=0.116, chin_f=-0.398, cheek_x=0.282, cheek_z=-0.085, hollow=-0.05, crisp=0.0065, brow_z=0.066, brow_f=-0.374, brow_drop=0.030,
        nose_len=-0.202, nose_f=-0.466, nose_w=0.047, nose_top=0.026, hump=0.0, mouth_z=-0.322, mouth_w=0.108, lip_up=0.0115, lip_low=0.0235, neck=0.180, neck_y=0.100, ear=0.80, ear_x=0.292, ear_z=-0.055, ear_out=4, mouth_f=0.002)}

    def field(self):
        k, c = self, self.crisp
        skull = ball((0, 0.045, 0.130), k.skull)
        jz = k.jaw_z
        mask = cut_by(c,
            ((0, -1, 0.44), (0, -0.344, 0.110)),                     # forehead
            ((0.56, -0.80, 0.42), (0.150, -0.330, 0.110)),           # its corner toward the temple
            ((0.95, -0.28, 0.22), (0.256, -0.170, 0.070)),           # temple
            ((0, -1, -0.02), (0, -0.342, -0.200)),                   # middle of the face
            ((0.58, -0.81, -0.02), (0.205, -0.272, k.cheek_z)),      # front of the cheekbone
            ((0.50, -0.72, -0.24 - k.hollow), (0.185, -0.262, -0.185)),  # from the cheekbone in to the mouth
            ((0.955, -0.16, -0.26), (k.cheek_x, -0.060, k.cheek_z)),      # side of the face
            ((0.93, -0.30, -0.22), (k.jaw, -0.030, jz)),              # jaw
            ((0.60, -0.76, -0.24), (k.chin_w + 0.045, -0.300, -0.420)),   # beside the chin
            ((0, -1, 0.02), (0, k.chin_f, -0.430)),                  # chin
            ((0.16, -0.10, -0.98), (0.030, -0.300, -0.497)),         # under it
            ((0.30, 0.10, -0.94), (k.jaw - 0.012, -0.010, jz - 0.062)),   # lower edge of the jaw
            ((0, 1, 0.25), (0, 0.075, -0.250)), ((0, 0.2, 1), (0, 0, 0.300)))
        flat = lambda f: (lambda p: f(np.stack([np.sqrt(p[:, 0] ** 2 + 0.00004), p[:, 1], p[:, 2]], 1)))
        head = blend(0.085, skull, flat(mask))
        # brow: a wedge that overhangs the eye, lower toward the nose
        bz, by = k.brow_z, k.brow_f
        brow = flat(cut_by(0.006, ((0, -1, 0.42), (0.10, by, bz + 0.012)), ((0.66, -0.74, 0.2), (0.190, by + 0.036, bz + 0.02)), ((0.05 + 1.2 * k.brow_drop, -0.40, -0.92), (0.10, by + 0.004, bz - 0.022)), ((0.1, -0.55, 1), (0.10, by + 0.012, bz + 0.026)), ((0, 1, 0), (0, -0.20, 0)), ((1, -0.2, 0), (0.246, -0.25, 0))))
        head = blend(0.034, head, brow)
        e, r = k.eye, k.eye_r
        head = carve(k.socket, head, both(ball((k.eye_x + 0.004, k.eye_y - r - 0.026, -0.010), (r * 1.62, r * 0.80, r * 1.02))))
        head = blend(0.016, head, both(ball(e, (r * 1.17, r * 1.17, r * 1.14))))
        # fold of the upper lid, and the soft plane below the eye
        head = blend(0.008, head, both(chain([tuple(e + np.array((math.sin(math.radians(a)) * 1.10, -math.cos(math.radians(a)) * 1.02, 0.62 + 0.10 * math.cos(math.radians(a * 1.4)))) * r) for a in range(-42, 63, 15)], 0.0105)))
        # nose: bridge, two sides, a base; the tip is its own small plane
        nz, nf, w, nt = k.nose_len, k.nose_f, k.nose_w, k.nose_top
        lean = (nf + 0.372 + 0.0) / (nz + 0.022 - 0.045)
        nose = flat(cut_by(0.0050, ((0, -1, lean), (0, nf + 0.006, nz + 0.022)), ((0.86, -0.50, 0.02), (nt, nf + 0.030, nz + 0.060)), ((0.95, -0.24, 0.16), (w, nf + 0.070, nz + 0.030)), ((0, -0.80, -0.55), (0, nf + 0.010, nz + 0.012)), ((0, -0.10, -1), (0, nf + 0.05, nz - 0.016)), ((0, -0.35, 1), (0, -0.372, 0.052)), ((0, 1, 0), (0, -0.28, 0))))
        head = blend(0.018, head, nose)
        if k.hump:
            head = blend(0.016, head, ball((0, -0.408 - k.hump, -0.070), (0.014, 0.022, 0.040)))
        head = blend(0.012, head, both(ball((w * 0.98, nf + 0.074, nz + 0.006), (0.021, 0.036, 0.023))))
        head = carve(0.007, head, both(ball((w * 0.58, nf + 0.052, nz - 0.022), (0.011, 0.022, 0.012))))
        # mouth: firm lips with an edge, on a slightly rounded plane
        mz, mw = k.mouth_z, k.mouth_w
        head = blend(0.030, head, ball((0, -0.300, mz + 0.030), (0.105, 0.080, 0.100)))
        head = blend(0.030, head, brick((0, -0.322, -0.280), (0.046, 0.044, 0.062), 0.016, (8, 0, 0)))
        head = blend(0.050, head, both(ball((0.022, k.chin_f + 0.074, -0.436), (0.070, 0.062, 0.050))))
        yl, yc = -0.378 + k.mouth_f, -0.334 + k.mouth_f
        up = blend(0.008, both(limb((0.014, yl - 0.004, mz + 0.012), (mw * 0.95, yc, mz + k.corner + 0.002), k.lip_up, 0.005)), ball((0, yl, mz + 0.010), k.lip_up * 0.9))
        low = both(limb((0.010, yl, mz - 0.019), (mw * 0.86, yc, mz + k.corner - 0.005), k.lip_low, 0.007))
        head = blend(0.010, head, up)
        head = blend(0.010, head, low)
        head = carve(0.016, head, both(ball((mw * 1.08, front(head, mw * 1.08, mz + k.corner) - 0.002, mz + k.corner), (0.009, 0.006, 0.011))), limb((0, yl - 0.012, mz + 0.045), (0, yl - 0.014, mz + 0.078), 0.007, 0.005), ball((0, -0.405, mz - 0.062), (0.070, 0.022, 0.015)))
        # neck with its two cords
        head = blend(0.030, head, limb((0, k.neck_y - 0.02, -0.30), (0, k.neck_y + 0.050, -0.95), k.neck, k.neck * 1.08))
        head = blend(0.020, head, both(limb((0.215, 0.075, -0.280), (0.045, -0.060, -0.900), 0.042, 0.036)))
        head = blend(0.020, head, ball((0, -0.062, -0.640), (0.030, 0.028, 0.060)))
        for g, wd in self.extra:
            head = blend(wd, head, g)
        head = blend(0.010, head, both(self._ear()))
        for g, wd in self.cuts:
            head = carve(wd, head, g)
        self.skin = head

        def f(p):
            d = head(p)
            x = np.abs(p[:, 0])
            line = k.seam(x)
            gap = np.maximum(np.maximum(np.abs(p[:, 2] - line) - 0.0032 * np.clip((1 - x / mw) / 0.22, 0, 1) ** 0.5, x - mw * 0.96), p[:, 1] + 0.30)
            d = np.maximum(d, -gap)
            th, ph, q = self.lid_angles(p)
            u, l = self.rim(th)
            hole = np.maximum(np.maximum(ph - u, l - ph) * math.pi / 180 * k.eye_r, (np.abs(th) - k.wide) * math.pi / 180 * k.eye_r)
            near = q < k.eye_r + np.where(th < -20, 0.024, 0.060)
            d = np.where(near & (p[:, 1] < k.eye_y), np.maximum(d, -hole), d)
            return np.maximum(d, k.eye_r * 1.012 - q)
        return f


if __name__ == "__main__":  # a look at one head in grey
    import time
    import studio
    from planes import *
    reset()
    t0 = time.time()
    F = SharpFace()
    v, t = F.mesh(float(sys.argv[2]) if len(sys.argv) > 2 else 0.0080)
    print(len(t), "tris", round(time.time() - t0, 1), "s")
    me = bpy.data.meshes.new("h"); me.from_pydata(v.tolist(), [], t.tolist())
    o = bpy.data.objects.new("h", me); bpy.context.collection.objects.link(o)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    for s in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=F.eye_r * 0.99, location=(s * F.eye_x, F.eye_y, -0.005)); bpy.ops.object.shade_smooth()
    studio.set_up("clay")
    studio.views(sys.argv[1], [(0, 3), (38, 5), (90, 3), (20, 40)], tall=1.35, mid=-0.06, w=480, h=560, spp=16)
