"""Paints the textures of the snow map: drifted snow, lake ice and pine boughs.
Needs numpy, scipy and pillow. Output goes to public/textures.

  snow.webp, snow_n.webp   tiling snow with wind ripples, crust and a few pebbles poking through
  ice.webp                 tiling data: R long cracks (1 at the crack, fading out)  G fine cracks  B cloudy depth
  needles.webp             2x2 pine boughs growing from the bottom centre of each cell, as data:
                           R light and dark  G random id per twig  B lying snow  A signed distance to the edge"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from make_textures import OUT, N, fbm, wrapped

CELL, SS = 512, 2
S = CELL * SS
SPREAD = 26 * SS  # distance range stored in alpha, same as leaves.webp


def save_normal(h, strength, path):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    Image.fromarray(((np.stack([-gx * nz, gy * nz, nz], -1) * .5 + .5) * 255).astype("uint8")).save(path, quality=92)


def snow():
    rnd = random.Random(12)
    big, mid, fine = fbm(N, 1.6, 31), fbm(N, 1.15, 32), fbm(N, 0.7, 33)
    y, x = np.mgrid[0:N, 0:N] / N
    # wind ripples: bent parallel crests that come and go
    bend = 0.055 * (big - .5) * 4 + 0.012 * (mid - .5) * 4
    wave = 0.5 + 0.5 * np.sin(math.tau * (x * 5 + y * 11 + bend * 9))
    ripple = wave ** 1.6 * np.clip((big - .42) * 4, 0, 1)
    h = 0.55 * big + 0.22 * mid + 0.16 * ripple + 0.05 * fine
    # broken crust: a few flat plates standing a little proud
    crust = np.clip((fbm(N, 1.25, 35) - .62) * 14, 0, 1)
    h = h + 0.07 * crust
    v = 196 + 34 * (h - h.mean()) / h.std() * .35 + 8 * (fine - .5)
    col = Image.fromarray(np.stack([v * .955, v * .985, v * 1.03], -1).clip(0, 255).astype("uint8"))
    hi = Image.fromarray((h / h.max() * 215).astype("uint8"))
    dc, dh = ImageDraw.Draw(col), ImageDraw.Draw(hi)
    for i in range(70):  # pebbles and twigs
        px, py, r = rnd.random() * N, rnd.random() * N, rnd.uniform(2, 5.5)
        g = rnd.randint(92, 128)
        if i % 3:
            wrapped(None, lambda u, w: (dc.ellipse((u - r - 2, w - r, u + r + 3, w + r + 3), (150, 160, 182)), dc.ellipse((u - r, w - r * .8, u + r, w + r * .8), (g, g, g + 8)),
                                        dc.ellipse((u - r * .7, w - r * .8, u + r * .7, w - r * .1), (214, 220, 232)), dh.ellipse((u - r, w - r * .8, u + r, w + r * .8), 235)), px, py, 12)
        else:
            a, L = rnd.random() * 6.28, rnd.uniform(9, 20)
            wrapped(None, lambda u, w: dc.line((u, w, u + math.cos(a) * L, w + math.sin(a) * L), (118, 108, 110), 2), px, py, 24)
    col.save(os.path.join(OUT, "snow.webp"), quality=90)
    save_normal(gaussian_filter(np.asarray(hi, float) / 255, 1.6, mode="wrap"), 9, os.path.join(OUT, "snow_n.webp"))


def cells(n, seed, warp, reach):
    """Distance to the borders between n random cells, tiling, bent by noise so cracks wander."""
    rng = np.random.default_rng(seed)
    p = rng.random((n, 2))
    tiled = np.concatenate([p + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = np.mgrid[0:N, 0:N] / N
    q = np.stack([x + warp * (fbm(N, 1.9, seed + 1) - .5), y + warp * (fbm(N, 1.9, seed + 2) - .5)], -1).reshape(-1, 2)
    d, i = cKDTree(tiled).query(q, k=2)
    a, b = tiled[i[:, 0]], tiled[i[:, 1]]
    edge = np.abs((((a + b) / 2 - q) * (b - a)).sum(1)) / np.linalg.norm(b - a, axis=1)
    strength = ((i[:, 0] % n) * 7919 + (i[:, 1] % n) * 7919) % 97 / 97  # each border is open or nearly healed
    return (np.exp(-edge / reach) * (0.25 + 0.75 * strength)).reshape(N, N)


def ice():
    long = np.maximum(cells(9, 5, .10, .0035), cells(26, 9, .07, .0018) * .7)
    fine = np.maximum(cells(120, 15, .05, .0014), cells(420, 21, .03, .0009) * .6) * np.clip((fbm(N, 1.4, 41) - .35) * 3, 0, 1)
    cloud = 0.6 * fbm(N, 1.5, 44) + 0.4 * fbm(N, 1.0, 45)
    im = Image.fromarray((np.stack([long, fine, cloud], -1).clip(0, 1) * 255).astype("uint8"))
    d = ImageDraw.Draw(im)
    rnd = random.Random(3)
    for _ in range(26):  # stacks of trapped bubbles
        x, y = rnd.random() * N, rnd.random() * N
        for _ in range(rnd.randint(4, 16)):
            u, w, r = x + rnd.gauss(0, 16), y + rnd.gauss(0, 16), rnd.uniform(1.2, 5)
            wrapped(None, lambda a, b: d.ellipse((a - r, b - r, a + r, b + r), outline=(40, 210, 230), width=1), u, w, 8)
    im.save(os.path.join(OUT, "ice.webp"), quality=92)


def bough(seed):
    rnd = random.Random(seed)
    tone, ident, white = (Image.new("L", (S, S), v) for v in (70, 128, 0))
    cover = Image.new("L", (S, S), 0)
    dt, di, dw, dc = (ImageDraw.Draw(i) for i in (tone, ident, white, cover))

    def twig(p, ang, L, needle):
        n = int(L / (5.2 * SS))
        curl = rnd.uniform(-.35, .35)
        pts = []
        q, a = p, ang
        for i in range(n + 1):
            pts.append((q, a))
            a += curl / n
            q = (q[0] + math.cos(a) * L / n, q[1] + math.sin(a) * L / n)
        tid = rnd.randint(10, 245)
        for i, (q, a) in enumerate(pts):  # needles lie forward along the twig, darker underneath
            t = i / n
            for layer in (0, 1):
                for side in (-1, 1):
                    k = needle * rnd.uniform(.75, 1.1) * (1.05 - .45 * t)
                    b = a + side * rnd.uniform(.5, .95) * (1 - .4 * t) * (1 if layer == 0 else .55)
                    e = (q[0] + math.cos(b) * k, q[1] + math.sin(b) * k)
                    v = int((85 if layer == 0 else 170) * rnd.uniform(.75, 1.25) * (.8 + .35 * t))
                    w = int(2.6 * SS)
                    dt.line([q, e], fill=min(255, v), width=w)
                    di.line([q, e], fill=tid, width=w)
                    dc.line([q, e], fill=255, width=w)
        for i, (q, a) in enumerate(pts):  # snow lies along the top of the twig in lumps
            t = i / n
            r = needle * (.30 - .13 * t) * (0.45 + 0.9 * abs(math.sin(i * .55 + tid))) * rnd.uniform(.8, 1.15)
            if t > .06 and rnd.random() < .8:
                dw.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=255)
                dc.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=255)

    up = -math.pi / 2
    side = []
    for i in range(9):  # side twigs, shorter toward the tip
        t = .10 + .80 * i / 9
        for s in (-1, 1):
            side.append(((S / 2 + rnd.uniform(-4, 4), S * (.97 - .86 * t)), up + s * rnd.uniform(.72, .98), S * (.43 * (1 - t) ** .7 + .08) * rnd.uniform(.85, 1.1)))
    for p, a, L in side:
        twig(p, a, L, S * .078)
    twig((S / 2, S * .985), up, S * .90, S * .078)

    a = np.asarray(cover) > 127
    near = distance_transform_edt(~a, return_indices=True)
    sd = distance_transform_edt(a) - near[0]
    alpha = np.clip(.5 + sd / (2 * SPREAD), 0, 1)
    w = np.asarray(white.filter(ImageFilter.GaussianBlur(3 * SS)), float) / 255
    # painted light on the snow lumps, from the upper left
    soft = gaussian_filter(np.asarray(white, float) / 255, 7 * SS)
    gy, gx = np.gradient(soft)
    lit = np.clip(.80 + (-(gx * .6 + gy * .8)) * -22, .45, 1.1)
    r = np.asarray(tone, float) / 255 * (1 - w) + lit * .9 * w
    # needles just under a lump sit in its shade
    r *= 1 - .45 * np.clip(np.roll(soft, 7 * SS, 0) - w, 0, 1)
    iy, ix = near[1]
    img = np.stack([r[iy, ix], (np.asarray(ident, float) / 255)[iy, ix], w[iy, ix], alpha], -1).clip(0, 1)
    print(f"bough {seed}: {a.mean():.0%} covered, {w.mean():.0%} snow")
    return img.reshape(CELL, SS, CELL, SS, 4).mean((1, 3))


def needles():
    c = [bough(s) for s in (2, 5, 9, 17)]
    atlas = np.concatenate([np.concatenate(c[:2], 1), np.concatenate(c[2:], 1)], 0)
    atlas[..., 3] = np.maximum(atlas[..., 3], .02)  # browsers may drop colour under fully transparent pixels
    path = os.path.join(OUT, "needles.webp")
    Image.fromarray((atlas * 255 + .5).astype("uint8"), "RGBA").save(path, lossless=True, exact=True, method=6)
    print(os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    snow()
    ice()
    needles()
