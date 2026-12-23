"""Paints the leaf spray atlas that every tree and shrub is built from.
Needs numpy, scipy and pillow. Output goes to public/textures/leaves.webp.

Four sprays in a 2x2 grid, each growing from the bottom centre of its cell. Channels are data, not colour:
  R  painted light and dark within each leaf     G  random id per leaf (hue shift, thinning in front of the hero)
  B  height within the spray (0 lowest)          A  signed distance to the leaf edge, so small mips keep their shape
The top left corner holds a solid patch, used by the dark cores inside the crowns."""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "textures")
CELL, SS = 512, 2
S = CELL * SS
SPREAD = 26 * SS  # distance range stored in alpha


def outline(base, ang, L, W, curl):
    """Pointed oval leaf, returned as (left edge, right edge, midrib)."""
    c, s = math.cos(ang), math.sin(ang)
    left, right, mid = [], [], []
    for i in range(19):
        t = i / 18
        w = W * math.sin(math.pi * t ** 0.72) ** 0.85 * (1 - 0.25 * t)
        bend = curl * L * t * t
        for out, off in ((left, bend - w), (right, bend + w), (mid, bend)):
            out.append((base[0] + c * t * L - s * off, base[1] + s * t * L + c * off))
    return left, right, mid


def spray(seed):
    rnd = random.Random(seed)
    tone, ident, high = (Image.new("L", (S, S), v) for v in (90, 128, 0))
    cover = Image.new("L", (S, S), 0)
    leaves = []

    def twig(p, ang, length, n, size):
        q = p
        for i in range(n):
            t = (i + 0.6) / n
            q = (p[0] + math.cos(ang) * length * t, p[1] + math.sin(ang) * length * t)
            side = 1 if i % 2 else -1
            leaves.append((q, ang + side * rnd.uniform(0.65, 1.15), size * rnd.uniform(0.85, 1.15) * (1.05 - 0.25 * t), rnd.random() * 0.6 + 0.4 * t))
        leaves.append((q, ang + rnd.uniform(-0.2, 0.2), size, 0.95))
        ImageDraw.Draw(cover).line([p, q], fill=255, width=int(5 * SS))

    up = -math.pi / 2
    twig((S / 2, S * 0.96), up + rnd.uniform(-0.1, 0.1), S * 0.72, 7, S * 0.215)
    for start, length, n in ((0.92, 0.42, 5), (0.74, 0.40, 4), (0.55, 0.27, 2)):
        for side in (-1, 1):
            twig((S / 2, S * (start + rnd.uniform(-0.03, 0.03))), up + side * rnd.uniform(0.78, 1.0), S * length, n, S * 0.2)

    leaves.sort(key=lambda l: l[3])
    for (p, ang, L, h) in leaves:
        W = L * rnd.uniform(0.27, 0.33)
        left, right, mid = outline(p, ang, L, W, rnd.uniform(-0.16, 0.16))
        poly = left + right[::-1]
        # soft contact shade on whatever lies underneath
        m = Image.new("L", (S, S), 0)
        ImageDraw.Draw(m).polygon([(x + 3 * SS, y + 6 * SS) for x, y in poly], fill=170)
        tone.paste(28, mask=m.filter(ImageFilter.GaussianBlur(6 * SS)))
        v = rnd.uniform(0.86, 1.1)
        lit, dim = int(205 * v), int(152 * v)
        if math.cos(ang) > 0:
            lit, dim = dim, lit
        # paint the leaf off to one side, blur across its own surface, then cut it out cleanly
        t = Image.new("L", (S, S), (lit + dim) // 2)
        d = ImageDraw.Draw(t)
        d.polygon(left + mid[::-1], fill=dim)
        d.polygon(right + mid[::-1], fill=lit)
        d.ellipse((p[0] - L * .34, p[1] - L * .34, p[0] + L * .34, p[1] + L * .34), fill=int(104 * v))
        t = t.filter(ImageFilter.GaussianBlur(4 * SS))
        d = ImageDraw.Draw(t)
        d.line(mid[:16], fill=min(255, int(232 * v)), width=int(2.5 * SS))
        for k in range(4, 14, 3):
            d.line([mid[k], left[k + 2]], fill=int(136 * v), width=int(1.6 * SS))
            d.line([mid[k], right[k + 2]], fill=int(146 * v), width=int(1.6 * SS))
        cut = Image.new("L", (S, S), 0)
        ImageDraw.Draw(cut).polygon(poly, fill=255)
        tone.paste(t, mask=cut)
        ident.paste(int(rnd.uniform(8, 247)), mask=cut)
        high.paste(int(255 * h), mask=cut)
        cover.paste(255, mask=cut)

    a = np.asarray(cover) > 127
    near = distance_transform_edt(~a, return_indices=True)
    sd = distance_transform_edt(a) - near[0]
    alpha = np.clip(0.5 + sd / (2 * SPREAD), 0, 1)
    # colour channels bleed outward past the edge so filtering never picks up background
    iy, ix = near[1]
    rgb = [np.asarray(c, float)[iy, ix] / 255 for c in (tone, ident, high)]
    img = np.stack([*rgb, alpha], -1)
    print(f"spray {seed}: {len(leaves)} leaves, {a.mean():.0%} covered")
    return img.reshape(CELL, SS, CELL, SS, 4).mean((1, 3))


if __name__ == "__main__":
    c = [spray(s) for s in (3, 14, 27, 41)]
    atlas = np.concatenate([np.concatenate(c[:2], 1), np.concatenate(c[2:], 1)], 0)
    atlas[:16, :16] = (0.6, 0.5, 1, 1)
    # alpha never reaches zero, because browsers may drop colour under fully transparent pixels
    atlas[..., 3] = np.maximum(atlas[..., 3], 0.02)
    path = os.path.join(OUT, "leaves.webp")
    Image.fromarray((atlas * 255 + .5).astype("uint8"), "RGBA").save(path, lossless=True, exact=True, method=6)
    print(os.path.getsize(path) // 1024, "KB")
