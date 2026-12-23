"""Straw rope, the stuff homes in Hearthwick are built from: thousands of stalks laid with a slight twist and
sewn with strips of maple bark. Repeats both ways: x runs along the rope (2.6 m), y goes once around it.
Writes rope.png (colour) and rope_n.png (normals) to the folder given; tools/blender/holds.py puts them in the model file.
"""
import os
import sys
import tempfile
import numpy as np
from PIL import Image

W, H = 2048, 512
OUT = sys.argv[1] if len(sys.argv) > 1 else tempfile.gettempdir()
r = np.random.default_rng(7)
col = np.zeros((H, W, 3), np.float32) + (58, 34, 26)
hgt = np.zeros((H, W), np.float32)
SEAMS = 1  # stitches in one repeat
LAY = H / W * 2.0  # stalks climb twice around in one repeat, so the twist closes


def swell(x):  # the rope is pulled in at every stitch
    return 1 - np.exp(-((np.minimum(x % W, W - x % W) / 95) ** 2))


def lay(x0, y0, length, wide, colour, lift):
    xs = np.arange(int(length))
    t = xs / length
    y = y0 + (xs * LAY) + np.sin(t * 3.1 + r.uniform(0, 6)) * r.uniform(0, 5)
    taper = np.minimum(1, np.minimum(t, 1 - t) * 14 + 0.25)
    for k in range(-int(wide) - 1, int(wide) + 2):
        off = k / wide
        prof = np.sqrt(np.clip(1 - (off / taper) ** 2, 0, 1))
        yy, xx = (y + k).astype(int) % H, (x0 + xs) % W
        h = lift + prof * 0.35 + swell(xx) * 0.30
        ok = (prof > 0) & (h > hgt[yy, xx])
        shade = (0.66 + 0.46 * prof - 0.13 * off) * (0.86 + 0.18 * swell(xx))
        yy, xx = yy[ok], xx[ok]
        hgt[yy, xx] = h[ok]
        col[yy, xx] = np.array(colour) * shade[ok, None]


tones = np.array([(222, 194, 140), (238, 216, 168), (204, 168, 112), (250, 234, 194), (184, 142, 94), (212, 198, 160), (166, 128, 94)], np.float32)
odds = np.array([.27, .22, .2, .09, .09, .09, .04])
for i in range(7200):
    c = tones[r.choice(len(tones), p=odds)] * r.uniform(0.92, 1.06)
    lay(r.integers(W), r.uniform(0, H), r.uniform(180, 620), r.uniform(2.2, 5.2), c, 0.05 + 0.5 * i / 7200 * r.uniform(0.7, 1))
# a few loose stalks that stand proud and catch the light
for i in range(90):
    lay(r.integers(W), r.uniform(0, H), r.uniform(120, 300), r.uniform(2, 3), (250, 224, 164), 0.72)

# the rope is twisted from strands as thick as an arm: between them it is deep and dark, coarse enough to be seen from the game's camera
STRANDS = 4
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
u = ((yy - xx * LAY) / (H / STRANDS)) % 1
bulge = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1))
hgt = hgt * (0.55 + 0.45 * bulge) + 0.9 * bulge
strand = (0.50 + 0.56 * np.clip(bulge * 1.15, 0, 1) ** 1.3) * (1.05 - 0.13 * u)  # each lit from one side
col *= strand[..., None]
col[..., 2] *= 0.92 + 0.08 * bulge

# stitches: flat strips of bark, each a hair different, going right round
for s in range(SEAMS):
    cx = s * W / SEAMS + r.uniform(-6, 6)
    wob = np.sin(yy / H * 2 * np.pi + s) * 4
    d = (xx - cx - wob - 26 * np.sin(yy / H * 2 * np.pi + 1) + W / 2) % W - W / 2
    wide = 10 + r.uniform(-2, 3) + 2 * np.sin(yy / H * 6 * np.pi + s * 2)
    e = np.abs(d) / wide
    band = e < 1
    grain = 0.5 + 0.5 * np.sin(d * 1.1 + 1.5 * np.sin(yy / H * 4 * np.pi + s))
    tone = np.array((188, 148, 102), np.float32) * (0.82 + 0.26 * grain[..., None]) * (1.12 - 0.35 * e[..., None] ** 3)
    col[band] = tone[band]
    hgt[band] = (1.85 + 0.14 * np.sqrt(np.clip(1 - e ** 2, 0, 1)) + 0.02 * grain)[band]
    edge = (e >= 1) & (e < 1.5)  # the straw sinks into shade beside it
    col[edge] *= (0.70 + 0.6 * (e[edge] - 1))[:, None]

h = hgt
for ax in (0, 1):  # a light blur, so single pixels don't sparkle
    h = 0.5 * h + 0.25 * (np.roll(h, 1, ax) + np.roll(h, -1, ax))
gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 5.5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 5.5
n = np.dstack([-gx, gy, np.ones_like(h)])
n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(np.uint8(np.clip(col, 0, 255))).save(os.path.join(OUT, "rope.png"))
Image.fromarray(np.uint8(np.clip(n * 127.5 + 127.5, 0, 255))).save(os.path.join(OUT, "rope_n.png"))
