"""Human heads as one continuous surface: sockets, lids, nose, lips and ears grow out of the skin and nothing is laid on top of it.

A head is measured in its own height: 1.0 from chin to crown, z = 0 on the line of the eyes, facing -Y. `Face` turns some forty numbers into a blended volume,
adds whatever only this person has, bends it slightly out of true, and returns a mesh whose triangles sit where a close-up looks: eyes, nose and mouth.
"""
import numpy as np
from skimage.measure import marching_cubes

from sculpt import ball, blend, brick, carve, limb
from kit import *
import kit

S2 = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def smin(k, a, b):
    """The nearer of two distances, softened where they meet."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(k, a, b):
    return -smin(k, -a, -b)


def loft(rows, p=2.4):
    """Upright body with rounded box sections: rows of (z, half width, half depth, y centre), joined by a smooth curve."""
    from scipy.interpolate import PchipInterpolator
    T = np.array(rows, float)
    fs = [PchipInterpolator(T[:, 0], T[:, i]) for i in (1, 2, 3)]

    def f(q):
        z = np.clip(q[:, 2], T[0, 0], T[-1, 0])
        a, b, c = (g(z) for g in fs)
        k = (np.abs(q[:, 0] / a) ** p + np.abs((q[:, 1] - c) / b) ** p) ** (1 / p)
        d = (k - 1) * np.minimum(a, b)
        o = np.abs(q[:, 2] - z)
        return np.where(o > 0, np.sqrt(np.maximum(d, 0) ** 2 + o ** 2), d)
    return f


def turned(f, c, deg):
    """The same shape turned about c by degrees round x, y and z."""
    m = Matrix.Identity(3)
    for ax, a in zip("XYZ", deg):
        m = m @ Matrix.Rotation(math.radians(a), 3, ax)
    m, c = np.array(m), np.array(c, float)
    return lambda p: f((p - c) @ m + c)


def both(f):
    """Mirrors a shape made for the left side (x > 0)."""
    return lambda p: f(np.stack([np.sqrt(p[:, 0] ** 2 + 0.0001), p[:, 1], p[:, 2]], 1))  # rounded at the middle, or a crease would run down the face


def front(f, x, z):
    """How far forward a volume reaches at (x, z)."""
    y = np.linspace(-0.62, 0, 400)
    d = f(np.stack([np.full(400, x), y, np.full(400, z)], 1))
    return float(y[np.argmax(d < 0)])


def chain(pts, r):
    """An even roll through points."""
    fs = [limb(p, q, r, r) for p, q in zip(pts, pts[1:])]
    return lambda p: np.min([f(p) for f in fs], 0)


class Face:
    """Every number is a share of the head's height. The left side is given; `bend` breaks the symmetry afterwards."""
    base = dict(
        skull=(0.335, 0.375, 0.325), crown=0.0, forehead=(0.265, 0.21, 0.23), brow=0.040, brow_z=0.110, brow_out=0.0, 
        jaw_w=0.235, jaw_z=-0.30, chin=(0.080, 0.070, 0.060), chin_y=0.0, chin_z=0.0, face_w=1.0, cheekbone=0.090, cheek=0.085, cheek_z=0.0, jowl=0.0, under=0.0,
        eye_x=0.140, eye_y=-0.292, eye_r=0.080, up=25.0, low=19.0, wide=50.0, slant=3.0, hood=0.0, bag=0.0, socket=0.052,
        nose_w=0.043, nose_l=0.0, nose_out=0.0, bridge=0.032, hump=0.0, tip=0.050, tip_z=0.0, wing=0.036,
        mouth_w=0.125, mouth_z=-0.318, lip_up=0.018, lip_low=0.025, corner=0.0, muzzle=0.115, muzzle_y=0.0, fold=0.35, philtrum=1.0,
        ear=1.0, ear_out=7.0, ear_x=0.30, ear_z=-0.045, neck=0.165, neck_y=0.120, soft=1.0)

    def __init__(self, extra=(), cuts=(), bend=None, **k):
        self.k = {**self.base, **k}
        self.extra, self.cuts, self.bend = list(extra), list(cuts), bend or {}
        self.__dict__.update(self.k)

    @property
    def eye(self):
        return np.array((self.eye_x, self.eye_y, -0.005))

    def lid_angles(self, p, side_mirrored=True):
        """Direction of each point from its eye, sideways (outwards positive) and up, in degrees, and the distance."""
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - self.eye
        r = np.linalg.norm(q, axis=1)
        a = math.radians(9)  # the eyes look a little outwards
        x, y = q[:, 0] * math.cos(a) + q[:, 1] * math.sin(a), -q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a)
        return np.degrees(np.arctan2(x, -y)), np.degrees(np.arcsin(np.clip(q[:, 2] / np.maximum(r, 1e-6), -1, 1))), r

    def rim(self, th):
        """Height of the upper and lower lid's edge at a sideways angle: the upper highest towards the nose, the lower lowest towards the temple."""
        t = np.clip(th / self.wide, -1, 1)
        tilt = self.slant * t
        up = self.up * np.maximum(0, 1 - np.abs(t + 0.10 * (1 - t * t)) ** 2.3) ** 0.75 + tilt
        low = -self.low * np.maximum(0, 1 - np.abs(t - 0.14 * (1 - t * t)) ** 2.6) ** 0.70 + tilt
        return up, low

    def seam(self, x):
        """Height of the line where the lips meet."""
        return self.mouth_z - 0.004 + (self.corner + 0.004) * np.minimum(np.abs(x) / self.mouth_w, 1.2) ** 2 - 0.0045 * np.exp(-(x / 0.018) ** 2)

    def field(self):
        k, s = self, self.soft
        W = k.face_w
        nz, ny = -0.172 - k.nose_l + k.tip_z, -0.478 - k.nose_out
        mask = loft([(-0.485 + k.chin_z, 0.085 * W, 0.080, -0.245 + k.chin_y), (-0.44 + k.chin_z, 0.145 * W, 0.140, -0.190 + k.chin_y), (min(-0.37 + 0.6 * k.chin_z, k.jaw_z - 0.01), 0.92 * k.jaw_w, 0.225, -0.110), (k.jaw_z + 0.02, 1.04 * k.jaw_w, 0.285, -0.060),
                     (-0.17, 0.5 * (0.285 * W + 1.04 * k.jaw_w), 0.325, -0.020), (-0.02, 0.300 * W, 0.345, 0.0), (0.12, 0.29 * W, 0.335, 0.0)], 2.35)
        head = blend(0.09 * s, ball((0, 0.030, 0.120 + k.crown), k.skull), mask, ball((0, -0.160, 0.145), k.forehead))
        # the middle of the face, from which the nose rises
        head = blend(0.070 * s, head, ball((0, -0.290, -0.110), (0.125 * W, 0.105, 0.175)))
        # planes of the face
        head = blend(0.060 * s, head, both(limb((0.125, -0.262, -0.090), (0.255, -0.120, -0.055), k.cheekbone * 0.80, k.cheekbone * 0.62)), ball((0, -0.312, k.mouth_z + 0.035), (k.muzzle, 0.120 + k.muzzle_y, 0.125)))
        head = blend(0.070 * s, head, both(ball((0.158, -0.238, -0.200 + k.cheek_z), (k.cheek, k.cheek * 0.95, k.cheek))))
        if k.jowl:
            head = blend(0.055, head, both(ball((0.165, -0.165, -0.385), (0.070 * k.jowl, 0.085 * k.jowl, 0.060 * k.jowl))))
        if k.under:  # soft flesh between chin and throat
            head = blend(0.060, head, ball((0, -0.170, -0.460 + k.chin_z), (0.150 * k.under, 0.150, 0.070 * k.under)))
        head = blend(0.040, head, ball((0, -0.330 + k.chin_y, -0.435 + k.chin_z), k.chin))
        head = blend(0.050, head, both(limb((0.045, -0.350 - k.brow_out, k.brow_z - 0.008), (0.215, -0.255, k.brow_z + 0.012), k.brow, k.brow * 0.80)))
        head = carve(k.socket, head, both(ball((k.eye_x - 0.004, k.eye_y - k.eye_r - 0.006, -0.008), np.array((1.10, 0.72, 0.72)) * k.eye_r)))
        head = carve(0.11, head, both(ball((0.408, -0.190, 0.080), (0.080, 0.095, 0.120))))
        # lids: skin drawn over the ball
        e, r = k.eye, k.eye_r
        lids = both(ball(e, (r * 1.15, r * 1.15, r * 1.12)))
        head = blend(0.046, head, lids)
        if k.hood:  # a heavy fold which hangs over the outer half
            head = blend(0.018, head, both(limb(e + np.array((-0.25, -0.88, 0.60)) * r, e + np.array((0.86, -0.45, 0.36)) * r, 0.022 * k.hood, 0.026 * k.hood)))
        if k.bag:
            head = blend(0.020, head, both(limb(e + np.array((-0.62, -0.75, -0.46)) * r, e + np.array((0, -0.82, -0.76)) * r, 0.012 * k.bag, 0.016 * k.bag)), both(limb(e + np.array((0, -0.82, -0.76)) * r, e + np.array((0.72, -0.50, -0.56)) * r, 0.016 * k.bag, 0.012 * k.bag)))
        # nose
        nose = blend(0.030, limb((0, -0.352, 0.060), (0, -0.408 - k.hump - k.nose_out * 0.45, -0.050), k.bridge, k.bridge * 1.10), limb((0, -0.408 - k.hump - k.nose_out * 0.45, -0.050), (0, ny + 0.030, nz + 0.010), k.bridge * 1.05, k.nose_w * 0.90), ball((0, ny + 0.018, nz), (k.tip, k.tip * 0.98, k.tip * 0.86)))
        nose = blend(0.040, nose, limb((0, -0.350, -0.040), (0, -0.398 - k.nose_out * 0.60, nz + 0.012), 0.040, max(0.046, k.nose_w * 1.02)))  # its root, so that no nose stands off the face
        nose = blend(0.022, nose, both(ball((k.nose_w * 1.12, -0.418 - k.nose_out * 0.7, nz - 0.014), (k.wing * 0.90, k.wing * 1.35, k.wing * 0.92))), ball((0, -0.430 - k.nose_out * 0.6, nz - 0.032), (0.020, 0.050, 0.020)))
        head = blend(0.048, head, nose)
        head = carve(0.010, head, both(ball((k.nose_w * 0.66, -0.440 - k.nose_out * 0.8, nz - 0.046), (0.0145, 0.026, 0.017))))
        # mouth: two lips with volume, corners which sink into the cheek; thin ones lie closer together, or there would be a hole between them
        mz, mw = k.mouth_z, k.mouth_w
        yl, yc = -0.424, -0.350
        up = blend(0.016, both(limb((0.022, yl - 0.004, mz + min(0.022, k.lip_up + 0.004)), (mw * 0.96, yc + 0.004, mz + k.corner + 0.002), k.lip_up, 0.006)), ball((0, yl, mz + min(0.016, k.lip_up * 0.92 - 0.001)), k.lip_up * 0.92))
        low = both(limb((0.012, yl + 0.004, mz - min(0.026, k.lip_low + 0.002)), (mw * 0.88, yc + 0.004, mz + k.corner - 0.006), k.lip_low, 0.009))
        head = blend(0.020, head, up)
        head = blend(0.018, head, low)
        head = carve(0.030, head, both(ball((mw * 1.07, front(head, mw * 1.07, mz + k.corner) - 0.007, mz + k.corner), (0.013, 0.011, 0.012))), limb((0, yl - 0.020, mz + 0.062), (0, yl - 0.022, mz + 0.090), 0.010 * k.philtrum, 0.008 * k.philtrum), ball((0, -0.442, mz - 0.072), (0.070, 0.026, 0.016)))
        if k.fold:  # from the wing of the nose past the mouth: a change of plane more than a line
            line = [(x, front(head, x, z) - 0.0125 + 0.0060 * k.fold * w, z) for x, z, w in ((k.nose_w + 0.072, nz - 0.018, 0.6), ((k.nose_w + 0.062 + mw * 1.30) / 2, (nz + mz) / 2 + 0.006, 1.0), (mw * 1.36, mz - 0.012, 0.35))]
            head = carve(0.028, head, both(chain(line, 0.0095)))
        head = blend(0.05, head, limb((0, k.neck_y - 0.02, -0.30), (0, k.neck_y + 0.045, -0.95), k.neck, k.neck * 1.10))
        for g, w in self.extra:
            head = blend(w, head, g)
        head = blend(0.012, head, both(self._ear()))
        for g, w in self.cuts:
            head = carve(w, head, g)
        self.skin = head

        def f(p):
            d = head(p)
            # the slit between the lips, and the room behind it
            x = np.abs(p[:, 0])
            line = k.seam(x)
            gap = np.maximum(np.maximum(np.abs(p[:, 2] - line) - 0.0032 * np.clip((1 - x / mw) / 0.22, 0, 1) ** 0.5, x - mw * 0.96), p[:, 1] + 0.32)
            d = np.maximum(d, -gap)
            # the opening of the eye
            th, ph, r = self.lid_angles(p)
            u, l = self.rim(th)
            hole = np.maximum(np.maximum(ph - u, l - ph) * math.pi / 180 * k.eye_r, (np.abs(th) - k.wide) * math.pi / 180 * k.eye_r)
            near = (r < k.eye_r + np.where(th < -20, 0.030, 0.09))
            d = np.where(near & (p[:, 1] < k.eye_y), np.maximum(d, -hole), d)
            return np.maximum(d, (k.eye_r * 1.012 - r))
        return f

    def _ear(self):
        k, z = self, self.ear
        c = np.array((self.ear_x * max(1, self.face_w), 0.055, self.ear_z))
        a = lambda x, y, h: tuple(c + np.array((x, y, h)) * z)
        plate = ball(a(0.018, 0.012, 0.0), (0.020 * z, 0.078 * z, 0.118 * z))
        pts = [a(0.024 + 0.010 * math.sin(math.radians(t)), 0.012 + 0.076 * math.cos(math.radians(t)) * (0.92 if t < 180 else 1), 0.022 + 0.092 * math.sin(math.radians(t))) for t in range(-55, 211, 14)]
        rim = chain(pts, 0.0165 * z)
        lobe = ball(a(0.022, -0.012, -0.102), (0.018 * z, 0.032 * z, 0.034 * z))
        inner = blend(0.006, limb(a(0.030, 0.030, 0.060), a(0.030, 0.048, -0.010), 0.013 * z, 0.014 * z), limb(a(0.030, 0.048, -0.010), a(0.026, 0.0, -0.066), 0.014 * z, 0.013 * z), ball(a(0.022, -0.050, -0.022), (0.015 * z, 0.014 * z, 0.022 * z)))
        ear = blend(0.012, plate, rim, lobe, inner)
        ear = carve(0.012, ear, ball(a(0.044, 0.004, -0.022), (0.022 * z, 0.030 * z, 0.036 * z)), ball(a(0.045, 0.014, 0.060), (0.016 * z, 0.034 * z, 0.020 * z)))
        return turned(ear, a(0.0, -0.055, 0.0), (6, 0, -self.ear_out))

    def warp(self, v):
        """Breaks the symmetry a little: nose and mouth off to one side, one side of the face higher, one corner deeper."""
        b, v = self.bend, v.copy()
        g = lambda c, r: np.exp(-(((v - np.array(c)) / r) ** 2).sum(1))
        # the lips were cut apart with room between them, or no jaw could open; here they are laid together
        x = np.abs(v[:, 0]) / self.mouth_w
        line = self.seam(v[:, 0])
        d = np.abs(v[:, 2] - line)
        gap = 0.0030 * np.clip((1 - x) / 0.22, 0, 1) ** 0.5
        v[:, 2] -= np.sign(v[:, 2] - line) * gap * np.exp(-np.maximum(d - gap, 0) / 0.012) * (x < 1.1) * S2((-0.30 - v[:, 1]) / 0.03)
        v[:, 0] += b.get("nose", 0) * g((0, -0.48, -0.17), (0.09, 0.12, 0.13)) + b.get("mouth", 0) * g((0, -0.42, self.mouth_z), (0.14, 0.12, 0.07))
        v[:, 2] += b.get("side", 0) * np.tanh(v[:, 0] / 0.12) * S2((-v[:, 1]) / 0.2) * S2((v[:, 2] + 0.45) / 0.2)
        v[:, 2] += b.get("smirk", 0) * g((self.mouth_w, -0.35, self.mouth_z), (0.055, 0.1, 0.05))
        return v

    def mesh(self, vox=0.0068, tris=9000, low=-0.92):
        """The surface, thinned but dense around eyes, nose and mouth: points and triangles in head heights, and how far each belongs to the lids, jaw and corners."""
        f = self.field()
        lo, hi = np.array((-0.58, -0.64, low)), np.array((0.58, 0.56, 0.56))
        v, t = surface(f, lo, hi, vox)
        # nobody sees the back of the eyeball's room
        th, ph, r = self.lid_angles(v)
        u, l = self.rim(th)
        hidden = (r < self.eye_r * 1.05) & ((ph > u + 16) | (ph < l - 16) | (np.abs(th) > self.wide + 14))
        hidden |= (v[:, 2] < low + 0.02)
        t = t[~hidden[t].any(1)]
        return v, t


def surface(f, lo, hi, vox, block=8):
    """Marching cubes, worked out only where the surface can be."""
    n = (np.ceil((hi - lo) / vox / block).astype(int)) * block + 1
    ax = [lo[i] + vox * np.arange(n[i]) for i in range(3)]
    ca = [a[::block] for a in ax]
    P = np.stack(np.meshgrid(*ca, indexing="ij"), -1).reshape(-1, 3)
    c = f(P).reshape([len(a) for a in ca])
    vol = np.repeat(np.repeat(np.repeat(c, block, 0), block, 1), block, 2)[:n[0], :n[1], :n[2]].copy()
    from scipy.ndimage import binary_dilation
    hot = binary_dilation(np.abs(c) < vox * block * 1.9, iterations=1)
    m = np.repeat(np.repeat(np.repeat(hot, block, 0), block, 1), block, 2)[:n[0], :n[1], :n[2]]
    I = np.argwhere(m)
    for k in range(0, len(I), 400000):
        i = I[k:k + 400000]
        vol[i[:, 0], i[:, 1], i[:, 2]] = f(np.stack([ax[j][i[:, j]] for j in range(3)], 1))
    v, t, _, _ = marching_cubes(vol, 0.0, spacing=(vox,) * 3, gradient_direction="descent")
    return v + lo, t
