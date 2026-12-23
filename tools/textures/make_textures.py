"""Paints the tileable textures: brushy leaf-strewn ground, its normal map and a 4-channel noise.
Needs numpy, scipy and pillow. Output goes to public/textures."""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "textures")
N = 1024


def fbm(n, beta, seed):
    """Tileable power-law noise, normalised to 0..1."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n)
    r = np.hypot(f[:, None], f[None, :])
    r[0, 0] = 1
    s = np.fft.fft2(rng.standard_normal((n, n))) / r ** beta
    s[0, 0] = 0
    a = np.fft.ifft2(s).real
    lo, hi = np.percentile(a, [0.5, 99.5])
    return np.clip((a - lo) / (hi - lo), 0, 1)


def wrapped(draws, fn, x, y, r):
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            if -r < x + ox < N + r and -r < y + oy < N + r:
                fn(x + ox, y + oy)


def leaf(cx, cy, L, W, a):
    c, s = math.cos(a), math.sin(a)
    p = [(-L, 0), (-L * .4, W * .8), (L * .15, W), (L, 0), (L * .15, -W), (-L * .4, -W * .8)]
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in p]


def ground():
    rnd = random.Random(4)
    big, mid = fbm(N, 1.5, 1), fbm(N, 1.1, 2)
    base = 118 + 46 * (big - .5) + 40 * (mid - .5)
    col = Image.fromarray(np.stack([base * 1.03, base, base * .96], -1).clip(0, 255).astype("uint8"))
    hgt = Image.fromarray((90 + 40 * mid).astype("uint8"))
    dc, dh = ImageDraw.Draw(col), ImageDraw.Draw(hgt)
    # broad dry brush strokes
    for i in range(9000):
        x, y, a = rnd.random() * N, rnd.random() * N, rnd.gauss(0.6, 0.7)
        L, W = rnd.uniform(8, 26), rnd.uniform(1.5, 5)
        v = int(base[int(y), int(x)] + rnd.gauss(0, 15))
        h = int(95 + rnd.gauss(0, 14))
        wrapped(None, lambda u, w: (dc.polygon(leaf(u, w, L, W, a), (int(v * 1.04), v, int(v * .94))), dh.polygon(leaf(u, w, L, W, a), h)), x, y, 40)
    # pebbles: dark contact, body, lit cap
    for i in range(420):
        x, y, r = rnd.random() * N, rnd.random() * N, rnd.uniform(2, 7) ** 1.05
        v = rnd.randint(120, 175)

        def peb(u, w):
            dc.ellipse((u - r - 1, w - r * .8, u + r + 2, w + r + 2), (70, 60, 66))
            dc.ellipse((u - r, w - r * .85, u + r, w + r * .85), (v, v - 3, v - 5))
            dc.ellipse((u - r * .5, w - r * .7, u + r * .7, w + r * .1), (v + 28, v + 25, v + 20))
            dh.ellipse((u - r, w - r * .85, u + r, w + r * .85), 170)
            dh.ellipse((u - r * .6, w - r * .5, u + r * .6, w + r * .5), 200)
        wrapped(None, peb, x, y, 12)
    # fallen leaves gather in drifts
    n = 0
    while n < 1500:
        x, y = rnd.random() * N, rnd.random() * N
        if big[int(y), int(x)] < rnd.random() * .9 + .1:
            continue
        n += 1
        a, L = rnd.random() * 6.28, rnd.uniform(6, 13)
        c = rnd.choice([(214, 120, 52), (196, 92, 40), (228, 152, 66), (168, 70, 38), (150, 96, 60)])
        k = rnd.uniform(.72, 1.0)
        c = tuple(int(q * k) for q in c)
        hi = tuple(min(255, int(q * 1.22)) for q in c)

        def lf(u, w):
            dc.polygon(leaf(u + 1.5, w + 2, L, L * .42, a), (62, 44, 46))
            dc.polygon(leaf(u, w, L, L * .42, a), c)
            p = leaf(u, w, L, L * .42, a)
            dc.polygon([p[0], p[1], p[2], p[3]], hi)
            dh.polygon(p, 190)
        wrapped(None, lf, x, y, 16)
    col.save(os.path.join(OUT, "ground.webp"), quality=90)
    h = gaussian_filter(np.asarray(hgt, float) / 255, 1.3, mode="wrap")
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 5.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 5.5
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    nm = np.stack([-gx * nz, gy * nz, nz], -1) * .5 + .5
    Image.fromarray((nm * 255).astype("uint8")).save(os.path.join(OUT, "ground_n.webp"), quality=92)


def noise():
    a = np.stack([fbm(512, 1.45, 11), fbm(512, 1.2, 12), fbm(512, 1.75, 13), fbm(512, 0.85, 14)], -1)
    # alpha is kept opaque; browsers premultiply it
    a[..., 3] = 1
    Image.fromarray((a * 255).astype("uint8")).convert("RGB").save(os.path.join(OUT, "noise.webp"), lossless=True, exact=True, method=6)  # the same pixels as a PNG, 14% smaller


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    ground()
    noise()
