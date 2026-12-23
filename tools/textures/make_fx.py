"""Paints the atlas that fire, smoke and scorched ground in a fight are drawn from.
Needs numpy, scipy and pillow. Output goes to public/textures/fx.webp (about a minute).

Flames are a small simulated cloud of hot gas and bursts are clots of fire flying apart, both brushed over with a filter that turns them into flat strokes with firm edges.
8 x 8 cells, read left to right and top to bottom:
  0-15 and 16-31  two bursts, from flash to thinning smoke     32-47  tongues of fire that repeat, their foot at the bottom of the cell
  rows 6 and 7    two scorch marks of 2 x 2 cells each, then empty
Channels are data, not colour:   R  heat   G  how much it covers   B  painted light, brighter toward the upper left
In the scorch marks R is the glowing cracks and G the soot."""
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, uniform_filter, zoom

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "textures")
CELL, GRID, N = 192, 8, 256
BURST, LOOP = 16, 16
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
KX, KY = np.meshgrid(np.fft.rfftfreq(N) * 2 * np.pi, np.fft.fftfreq(N) * 2 * np.pi)
K2 = KX ** 2 + KY ** 2
K2[0, 0] = 1


def lumps(rng, size):
    """Smooth random field, about -1 to 1."""
    f = gaussian_filter(rng.standard_normal((N, N)), size, mode="wrap")
    return f / np.abs(f).max()


class Gas:
    """Hot gas on a square, y down. Velocities are cells per step."""

    def __init__(self):
        self.u, self.v, self.heat, self.soot = (np.zeros((N, N), np.float32) for _ in range(4))

    def step(self, swell=None, lift=0.0, curl=0.0, cool=0.99, thin=0.995, drag=0.995):
        y, x = Y - self.v, X - self.u
        self.u, self.v, self.heat, self.soot = (map_coordinates(f, (y, x), order=1, mode="constant") for f in (self.u, self.v, self.heat, self.soot))
        self.v -= lift * self.heat
        if curl:  # keeps small eddies alive, which are what makes fire look like fire
            w = np.gradient(self.v, axis=1) - np.gradient(self.u, axis=0)
            gy, gx = np.gradient(gaussian_filter(np.abs(w), 1.5))
            l = np.hypot(gx, gy) + 1e-5
            self.u += curl * gy / l * w
            self.v -= curl * gx / l * w
        # keep the flow free of sinks, except where gas is swelling
        fu, fv = np.fft.rfft2(self.u), np.fft.rfft2(self.v)
        div = 1j * (KX * fu + KY * fv)
        if swell is not None:
            div = div - np.fft.rfft2(swell)
        fu += 1j * KX * div / K2
        fv += 1j * KY * div / K2
        self.u, self.v = (np.fft.irfft2(f, (N, N)).astype(np.float32) * drag for f in (fu, fv))
        self.heat *= cool
        self.soot *= thin


def brush(planes, r):
    """Kuwahara filter: every point takes the mean of the calmest of four neighbours, which leaves flat strokes and firm edges."""
    lum = planes[1] + 0.6 * planes[0]
    best, out = np.full(lum.shape, np.inf), [p.copy() for p in planes]
    size = r + 1
    for oy in (-r // 2, r - r // 2):
        for ox in (-r // 2, r - r // 2):
            def box(f):
                return np.roll(uniform_filter(f, size, mode="constant"), (oy, ox), (0, 1))
            m = box(lum)
            var = box(lum * lum) - m * m
            pick = var < best
            best = np.where(pick, var, best)
            for o, p in zip(out, planes):
                o[pick] = box(p)[pick]
    return out


def paint(heat, soot, strokes=(4, 3), light=None):
    """One frame, brushed, as three planes of CELL x CELL."""
    cover = np.clip(soot, 0, 1)
    thick = gaussian_filter(cover, 5)
    gy, gx = np.gradient(thick)
    if light is None:
        light = np.clip(0.5 + (gx + gy) * 14 + (gaussian_filter(cover, 1.2) - thick) * 1.2, 0, 1)
    planes = [zoom(p, 1.5, order=1) for p in (np.clip(heat, 0, 1), cover, light)]
    for r in strokes:
        planes = brush(planes, r)
    k = CELL / planes[0].shape[0]
    return [np.clip(zoom(gaussian_filter(p, 0.5), k, order=1), 0, 1)[:CELL, :CELL] for p in planes]


def burst(seed):
    """Round clots of fire thrown outward from one point, each lit like a ball, cooling to smoke that frays from its rim."""
    rng, frames = np.random.default_rng(seed), []
    wx, wy, rag = (lumps(rng, k) for k in (9, 9, 4))
    clots = []
    for i in range(46):
        far = rng.uniform(0, 1) ** 0.7
        clots.append((i * 2.4 + rng.uniform(-0.5, 0.5), far * 88, rng.uniform(15, 27) * (1.15 - 0.45 * far), rng.uniform(-0.16, 0.12) - 0.30 * far, rng.uniform(0, 1)))
    clots.sort(key=lambda c: -c[1])  # the middle lies on top
    for n in range(BURST):
        t = n / (BURST - 1)
        go, grow = 1 - np.exp(-5.2 * (t + 0.035)), 0.42 + 0.75 * (1 - np.exp(-6 * t))
        heat, cover, light = np.zeros((N, N)), np.zeros((N, N)), np.full((N, N), 0.5)
        bend = 6 + 12 * t
        px, py = X - N / 2 + wx * bend, Y - N / 2 + wy * bend + 16 * t * t  # smoke rises
        for ang, far, size, warm, own in clots:
            r = size * grow * (1 - 0.75 * np.clip((t - 0.45 - own * 0.25) / 0.45, 0, 1))
            if r < 1.5:
                continue
            dx, dy = (px - np.cos(ang) * far * go) / r, (py - np.sin(ang) * far * go) / r
            d = np.hypot(dx, dy) + rag * (0.18 + 0.75 * t)
            on = np.clip((1 - d) * r / 2.5, 0, 1)
            up = np.sqrt(np.clip(1 - d * d, 0, 1))
            lit = np.clip(0.42 - 0.42 * dx * 0.7 - 0.42 * dy * 0.9 + 0.12 * up, 0, 1)
            glow = np.clip(1.32 + warm - 2.15 * t ** 0.72 + 0.34 * (up - 0.6) * (0.4 + t) + 0.10 * rag, 0, 1)
            heat, light = heat * (1 - on) + glow * on, light * (1 - on) + lit * on
            cover = np.maximum(cover, on * np.clip(1.25 - 0.55 * t, 0, 1))
        frames.append(paint(heat, cover * np.clip((1 - t) * 6 + 0.12, 0, 1), (4, 3), light))
    return frames


def tongue(seed):
    rng, g, kept = np.random.default_rng(seed), Gas(), []
    foot = sum(k * np.exp(-(((X - N / 2 - d) / w) ** 2) - (((Y - (N - 22)) / 11) ** 2)) for d, w, k in ((0, 26, 1.0), (-34, 15, 0.8), (32, 17, 0.85))).astype(np.float32)
    lead, every = 90, 3
    for i in range(lead + every * LOOP * 2):
        blow = np.clip(foot, 0, 1) * (0.85 + 0.3 * np.sin(i * 0.37 + X * 0.05))
        g.heat, g.soot = np.maximum(g.heat, blow), np.maximum(g.soot, blow)
        g.u += foot * (np.sin(i * 0.21 + X * 0.03) * 0.25 + rng.standard_normal() * 0.15) - (X - N / 2) / N * 0.35 * g.heat  # flames draw together as they rise
        g.u += lumps(rng, 7) * 0.30 * g.heat
        g.step(lift=0.30, curl=0.30, cool=0.975, thin=0.978, drag=0.97)
        if i >= lead and (i - lead) % every == 0:
            kept.append((g.heat.copy(), g.soot.copy()))
    frames = []
    rise = np.clip((N - Y) / N, 0, 1)
    for i in range(LOOP):  # the end flows into the start
        k = i / LOOP
        h, s = (kept[i][j] * k + kept[i + LOOP][j] * (1 - k) for j in (0, 1))
        near = (Y * 0.72 + N * 0.28, (X - N / 2) * 0.72 + N / 2)  # fills the cell
        frames.append(paint(*(map_coordinates(f, near, order=1) for f in (h * 1.15 - 0.10, np.clip(s * 2.6 - 0.25 - rise * 0.5, 0, 1)))))
    return frames


def scorch(seed):
    """Soot thrown outward from the middle, with cracks that branch."""
    S, rng = CELL * 2, np.random.default_rng(seed)
    y, x = (np.mgrid[0:S, 0:S].astype(np.float32) - S / 2) / (S / 2)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    rough = zoom(lumps(rng, 9), S / N, order=1)
    fine = zoom(lumps(rng, 3), S / N, order=1)
    rays = np.interp(a, np.linspace(-np.pi, np.pi, 72), np.append(*(lambda v: (v, v[:1]))(rng.uniform(0, 1, 71))))
    edge = 0.52 + 0.26 * rays + 0.22 * rough
    soot = np.clip((edge - r) / 0.24, 0, 1) * (0.62 + 0.38 * np.clip(1.25 - r * 1.3, 0, 1)) * (0.86 + 0.28 * fine)
    line = np.zeros((S, S), bool)

    def crack(px, py, ang, length, wide):
        while length > 0 and wide > 0.4:
            px, py = px + np.cos(ang) * 2, py + np.sin(ang) * 2
            length -= 2
            if not (4 < px < S - 4 and 4 < py < S - 4):
                return
            w = int(np.ceil(wide))
            yy, xx = np.mgrid[-w:w + 1, -w:w + 1]
            at = np.hypot(xx, yy) <= wide
            line[int(py) - w:int(py) + w + 1, int(px) - w:int(px) + w + 1] |= at
            wide *= 0.988
            if rng.random() < 0.10:
                ang += rng.uniform(-0.75, 0.75)
            if rng.random() < 0.045:
                crack(px, py, ang + rng.choice([-1, 1]) * rng.uniform(0.5, 1.0), length * 0.55, wide * 0.7)

    count = 9
    for i in range(count):
        crack(S / 2, S / 2, i / count * 6.283 + rng.uniform(-0.28, 0.28), S * rng.uniform(0.25, 0.44), rng.uniform(2.6, 4.2))
    near = np.exp(-distance_transform_edt(~line) / 2.0)
    planes = brush([near, np.clip(soot, 0, 1), np.clip(0.5 + rough * 0.5, 0, 1)], 4)
    planes[0] = np.maximum(planes[0] * 0.8, near)
    return [np.clip(p * np.clip((1 - r) * 12, 0, 1), 0, 1) for p in planes]


def main():
    sheet = np.zeros((CELL * GRID, CELL * GRID, 3), np.float32)

    def put(i, planes, pad=3):
        y, x = i // GRID * CELL, i % GRID * CELL
        n = planes[0].shape[0]
        fade = np.clip(np.minimum.reduce([np.arange(n), np.arange(n)[::-1]]) / pad, 0, 1)
        for c, p in enumerate(planes):
            # light needs no fade: nothing shows where nothing covers
            sheet[y:y + n, x:x + n, c] = p * fade[:, None] * fade[None, :] if c < 2 else p

    for i, f in enumerate(burst(4) + burst(11) + tongue(3)):
        put(i, f)
    for i, seed in enumerate((5, 8)):
        put(48 + i * 2, scorch(seed))
    img = Image.fromarray((np.clip(sheet, 0, 1) * 255).astype(np.uint8))
    img.save(sys.argv[1] if len(sys.argv) > 1 else os.path.join(OUT, "fx.webp"), quality=88, method=6)


if __name__ == "__main__":
    main()
