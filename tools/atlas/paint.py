"""Second step of the travel map: turns the frames from render.mjs into painted islands standing in the mist.

Usage: python3 tools/atlas/paint.py [place ...]    (all of them, the hero and the mist when none is named; needs numpy, opencv-python-headless and Pillow)
Writes public/atlas/<place>.webp, cut out with soft edges, and public/atlas/mist.webp, the sea they stand in.
"""
import os
import sys
import cv2
import numpy as np
from PIL import Image

SRC, OUT, W, H = 'shots/atlas', 'public/atlas', 1500, 1100
ROOM = 260 # empty rows added below each frame for its rock
H += ROOM
rng = np.random.default_rng(7)
# the piece of ground kept: centre and half size in metres; then gamma, saturation, and the colour of its rock.
# scrap: loose pieces smaller than this many pixels go. without: x, z and reach of something at the front edge that would be cut in half
ISLANDS = {
    'autumn': dict(c=(1.5, -3.0), r=(15.5, 13.0), gamma=0.86, sat=1.14, rock=(112, 78, 66)),
    'hearthwick': dict(c=(0.0, -6.5), r=(22.5, 16.5), gamma=0.84, sat=1.10, rock=(112, 78, 66), scrap=60000, without=(-9.3, 11.1, 5.2)),
    'bellfrost': dict(c=(21.5, -5.0), r=(14.5, 12.0), gamma=0.90, sat=1.10, rock=(104, 104, 128)),
    'moonwater': dict(c=(-19.0, -3.0), r=(15.5, 12.5), gamma=0.74, sat=1.12, rock=(66, 82, 98)),
    'reach': dict(c=(-17.0, -5.0), r=(16.0, 12.5), gamma=0.88, sat=1.08, rock=(168, 108, 80)),
    'glasswood': dict(c=(-5.0, -2.5), r=(14.5, 12.0), gamma=0.80, sat=1.06, rock=(48, 82, 92)),
}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloud(w, h, size, octaves=5):
    """Soft noise from 0 to 1, with features about `size` pixels wide."""
    out, amp = np.zeros((h, w), np.float32), 1.0
    for _ in range(octaves):
        g = rng.random((int(h / size) + 3, int(w / size) + 3)).astype(np.float32)
        big = cv2.resize(g, (int(g.shape[1] * size), int(g.shape[0] * size)), interpolation=cv2.INTER_CUBIC)
        out += amp * big[:h, :w]
        amp, size = amp * 0.5, max(size / 2, 2)
    lo, hi = np.percentile(out, (1, 99))
    return np.clip((out - lo) / (hi - lo), 0, 1).astype(np.float32)


def brush(img, r):
    """Kuwahara filter over eight overlapping wedges: flattens texture into dabs of paint and keeps the edges between them."""
    n = 2 * r + 1
    y, x = np.mgrid[-r:r + 1, -r:r + 1].astype(np.float32)
    far, turn = np.hypot(x, y), np.arctan2(y, x)
    grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    total, weight = np.zeros_like(img), np.zeros(img.shape[:2], np.float32)
    for k in range(8):
        off = np.abs((turn - k * np.pi / 4 + np.pi) % (2 * np.pi) - np.pi)
        w = (np.clip(1.15 - off / (np.pi / 4), 0, 1) * np.exp(-(far / r) ** 2 * 1.4) * (far <= r + 0.3)).astype(np.float32)
        w[r, r] = 0.6
        w /= w.sum()
        m, g = cv2.filter2D(img, -1, w), cv2.filter2D(grey, -1, w)
        v = np.maximum(cv2.filter2D(grey * grey, -1, w) - g * g, 0)
        q = 1 / (1 + (np.sqrt(v) * 60) ** 6)
        total += m * q[..., None]
        weight += q
    return total / np.maximum(weight, 1e-9)[..., None]


def cliff(foot, rock):
    """Rock hanging from the line `foot` (a row for every column, or 0 for none): tall facets that sink into the mist. Returns colour and cover."""
    n = 900
    px, py = rng.random(n) * W, rng.random(n) * H * 2.6
    tone, side = rng.random(n).astype(np.float32), rng.random(n).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # nearest of the scattered points, with rows squeezed so that every facet stands upright
    qy, qx = (py / 2.6 / 2).astype(int), (px / 2).astype(int)
    best, which = np.full((H // 2, W // 2), 1e9, np.float32), np.zeros((H // 2, W // 2), np.int32)
    sy, sx = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32)
    for i in range(n):
        d = np.abs(sx - qx[i]) + np.abs(sy - qy[i]) * 0.38
        m = d < best
        best[m], which[m] = d[m], i
    t = cv2.resize(tone[which], (W, H), interpolation=cv2.INTER_NEAREST)
    s = cv2.resize(side[which], (W, H), interpolation=cv2.INTER_NEAREST)
    has = foot > 0
    span = np.where(has)[0]
    mid, half = (span.min() + span.max()) / 2, (span.max() - span.min()) / 2
    taper = np.sqrt(np.clip(1 - ((np.arange(W) - mid) / half) ** 2, 0, 1))
    wave = cloud(W, 1, 90, 4)[0] * 0.6 + cloud(W, 1, 26, 2)[0] * 0.4
    long = taper ** 1.6 * (150 + 210 * wave)
    down = (yy - foot) / np.maximum(long, 1)
    base = np.array(rock[::-1], np.float32) / 255
    light = (0.34 + 0.62 * t) * (1 - 0.62 * np.clip(down, 0, 1))
    img = base * light[..., None] + np.array([0.05, 0.02, 0.05], np.float32) * s[..., None]
    img += (np.array([0.34, 0.24, 0.27], np.float32) - img) * (0.75 * np.clip(down, 0, 1) ** 1.5)[..., None]
    cover = has * smooth(-14, -2, yy - foot) * (1 - smooth(0.35, 1.0, down + (t - 0.5) * 0.22))
    return img.astype(np.float32), cover.astype(np.float32)


def island(name, c, r, gamma, sat, rock, scrap=9000, without=None):
    below = ((0, ROOM), (0, 0), (0, 0))
    img = np.pad(cv2.imread(f'{SRC}/{name}.png').astype(np.float32) / 255, below)
    at = np.pad(np.fromfile(f'{SRC}/{name}.f32', np.float32).reshape(H - ROOM, W, 4)[::-1], below)
    x, y, z, solid = (at[..., i] for i in range(4))
    ragged = (cloud(W, H, 170, 4) - 0.5) * 0.30
    out = np.hypot((x - c[0]) / r[0], (z - c[1]) / r[1]) + ragged
    keep = solid * (1 - smooth(0.94, 1.02, out)) * smooth(-13, -4, y)
    # Behind the middle that cuts each tree and rock out whole. In front, a tree rooted outside would leave a hole where it covers
    # the island, so there the cut is an oval on the picture instead.
    ground = (keep > 0.5) & (np.abs(y) < 1.2)
    rows, cols = np.where(ground)
    cx, cy = (np.percentile(cols, 1) + np.percentile(cols, 99)) / 2, np.average(rows)
    rx, ry = (np.percentile(cols, 99) - np.percentile(cols, 1)) / 2, np.percentile(rows, 99.5) - cy
    v, u = np.mgrid[0:H, 0:W].astype(np.float32)
    oval = np.hypot((u - cx) / rx, (v - cy) / ry) + ragged * 0.5
    front = (1 - smooth(0.95, 1.0, oval)) * solid * smooth(-13, -4, y)
    keep = np.where(v > cy, front, np.maximum(keep, front * smooth(cy - 60, cy, v)))
    keep *= smooth(0, 60, np.minimum(np.minimum(v, H - ROOM - v), np.minimum(u, W - u))) # the frame's own border, in case a tall tree reaches it
    if without:
        keep = keep * ((np.hypot(x - without[0], z - without[1]) > without[2]) | (y < 0.3))
    keep = cv2.medianBlur(keep.astype(np.float32), 5)
    # loose scraps, such as the top of a tree whose foot was cut away
    n, label, stats, _ = cv2.connectedComponentsWithStats((keep > 0.4).astype(np.uint8))
    whole = np.isin(label, [i for i in range(1, n) if stats[i, 4] > scrap]).astype(np.float32)
    keep *= cv2.dilate(cv2.morphologyEx(whole, cv2.MORPH_OPEN, np.ones((5, 5))), np.ones((5, 5)))
    keep = cv2.GaussianBlur(keep, (0, 0), 1.6)
    low = np.where(keep > 0.5, v, 0).max(axis=0)
    low[low < cy] = 0
    under, cover = cliff(cv2.GaussianBlur(low.reshape(1, -1), (0, 0), 2)[0] * (low > 0), rock)
    img = img * keep[..., None] + under * (1 - keep[..., None])

    img = brush(brush(img, 6), 3)
    # ink: thin dark lines where tones meet, as if drawn before painting
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    line = np.clip((cv2.GaussianBlur(g, (0, 0), 3.4) - cv2.GaussianBlur(g, (0, 0), 1.3)) * 7, 0, 1)
    img = np.clip(img, 0, 1) ** gamma
    grey = img.mean(axis=2, keepdims=True)
    img = grey + (img - grey) * sat
    img *= 1 - line[..., None] * 0.55 * np.array([0.80, 0.95, 0.90], np.float32)
    keep = np.maximum(keep, cover)
    rgba = np.dstack([np.clip(img, 0, 1)[..., ::-1], keep])
    # trim to what is left, then to the size it is shown at on a large screen
    ys, xs = np.where(keep > 0.02)
    box = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    k = 1000 / box.shape[1]
    box = cv2.resize(box, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    Image.fromarray((np.clip(box, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=82, alpha_quality=80, method=6)
    print(name, box.shape[1], box.shape[0], os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'kB')


def hero():
    img = cv2.imread(f'{SRC}/hero.png').astype(np.float32) / 255
    h = H - ROOM
    at = np.fromfile(f'{SRC}/hero.f32', np.float32).reshape(h, W, 4)[::-1]
    # where render.mjs stands him; everything within reach and above the paving is him
    keep = ((np.hypot(at[..., 0] + 1.2, at[..., 2] - 1.0) < 0.9) & (at[..., 1] > 0.12)).astype(np.uint8)
    n, label, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(keep, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))
    keep = cv2.GaussianBlur((label == 1 + stats[1:, 4].argmax()).astype(np.float32), (0, 0), 1.5)
    img = np.clip(brush(img, 4), 0, 1) ** 0.8
    ys, xs = np.where(keep > 0.02)
    box = np.dstack([img[..., ::-1], keep])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    k = 200 / box.shape[0]
    box = cv2.resize(box, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    Image.fromarray((np.clip(box, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/hero.webp', quality=86, method=6)
    print('hero', box.shape[1], box.shape[0])


def mist():
    w, h = 1600, 900
    a, b, warm = cloud(w, h, 420), cloud(w, h, 230), cloud(w, h, 520, 3)
    # streaks: the noise pushed sideways by itself
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n = cv2.remap(a, xx + (b - 0.5) * 260, yy + (warm - 0.5) * 110, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    n = np.clip(n * 0.75 + b * 0.25, 0, 1)
    deep, mid, pale, rose = (np.array(c, np.float32) / 255 for c in ((31, 23, 39), (64, 50, 76), (121, 101, 134), (134, 96, 104)))
    t = n[..., None]
    img = deep + (mid - deep) * smooth(0.05, 0.6, t) + (pale - mid) * smooth(0.5, 1.05, t) * 0.8
    img += (rose - img) * (smooth(0.55, 0.95, warm) * smooth(0.3, 0.8, n) * 0.5)[..., None]
    img *= (1 - 0.30 * smooth(0.5, 1.1, np.hypot((xx / w - 0.5) * 1.25, (yy / h - 0.5) * 1.25)))[..., None]
    img = brush(img.astype(np.float32), 9)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/mist.webp', quality=78, method=6)
    print('mist', os.path.getsize(f'{OUT}/mist.webp') // 1024, 'kB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    wanted = sys.argv[1:]
    for name, how in ISLANDS.items():
        if not wanted or name in wanted:
            island(name, **how)
    if not wanted:
        hero()
        mist()
