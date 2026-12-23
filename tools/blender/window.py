"""The frame every window over the world shares, and the ring around a portrait: public/hud/window.webp and public/hud/portrait.webp.
Same brass, paint and light as the display along the bottom (hud.py). src/ui/frame.css cuts the frame into nine pieces and stretches it to any size.

Usage: window.py [--draft] [--only=window|portrait]
"""
import hud
from hud import *

WIN = dict(w=640, h=360, edge=26, slice=56)  # pixels at full size: band of metal, and the part of each corner that is never stretched
RING = dict(w=264, r=95)                     # the picture inside is 190 across


def canvas(w, h):
    hud.Wd, hud.Hg = w, h


def window():
    w, h, e = WIN["w"], WIN["h"], WIN["edge"]
    canvas(w, h)
    a, b = 6, e - 6  # outer and inner line of the band
    p = [frame(b, b, w - b, h - b, b - a, 0.10, "rail", 15, -0.10, 0.02)]
    for inset, r, d in ((a + 1.5, 0.034, 0.03), (b - 0.5, 0.022, 0.01)):  # a rolled edge outside, a thin bead inside
        c = 15 - (inset - a) * 0.45
        q = [(inset + c, inset), (w - inset - c, inset), (w - inset, inset + c), (w - inset, h - inset - c), (w - inset - c, h - inset), (inset + c, h - inset), (inset, h - inset - c), (inset, inset + c)]
        for s, t in zip(q, q[1:] + q[:1]):
            p.append(tube([at(*s, d), at((s[0] + t[0]) / 2, (s[1] + t[1]) / 2, d), at(*t, d)], r, "brass", 10, subdiv=1))
            p.append(rivet(*s, r * 118, d - 0.02))
    # a brass shoe on every corner, held by one rivet
    for sx, sy in ((0, 0), (1, 0), (0, 1), (1, 1)):
        X, Y = (lambda x, k=sx: w - x if k else x), (lambda y, k=sy: h - y if k else y)
        pts = [(X(4), Y(20)), (X(20), Y(4)), (X(47), Y(4)), (X(41), Y(13)), (X(45), Y(21)), (X(27), Y(21)), (X(21), Y(27)), (X(21), Y(45)), (X(13), Y(41)), (X(4), Y(47))]
        p.append(slab(pts if (sx + sy) % 2 else pts[::-1], 0.09, "brass", 0.02, 0.022))
        p.append(rivet(X(16), Y(16), 4.2, 0.10, "iron"))
    return p


def portrait():
    s, r = RING["w"], RING["r"]
    canvas(s, s)
    c = s / 2
    p = [cogring(c, c, r + 22, r + 8, 24, 0.10, "iron", -0.14), round_(c, c, r, r + 16, 0.14, "rail", -0.06, 0.02),
         round_(c, c, r - 2, r + 5, 0.24, "brass", 0.0, 0.024, 0.02), round_(c, c, r + 12, r + 17, 0.13, "brass", 0.02, 0.016, 0.012)]
    for k in range(16):
        a = TAU * (k + 0.5) / 16
        p.append(rivet(c + math.cos(a) * (r + 8.6), c + math.sin(a) * (r + 8.6), 2.3, 0.08))
    # one small cluster of leaves, low on the left
    for k, (deg, rad, size, turn, mat, d) in enumerate(((132, 13, 34, -138, "leaforange", 0.24), (150, 15, 30, -108, "leafred", 0.16), (115, 14, 27, -172, "leafgold", 0.20), (140, 2, 20, -120, "leafgold", 0.42))):
        a = math.radians(deg)
        p += leaf(c + math.cos(a) * (r + rad), c + math.sin(a) * (r + rad), size, -turn * -1, mat, d, (-14, 12, -8)[k % 3], seed=k + 60)
    return p


if __name__ == "__main__":
    draft = "--draft" in sys.argv
    for name, make in (("window", window), ("portrait", portrait)):
        if any(a.startswith("--only=") and a != f"--only={name}" for a in sys.argv):
            continue
        reset()
        mats()
        make()
        render(f"/tmp/{name}-draft.webp" if draft else os.path.join(ROOT, "public", "hud", f"{name}.webp"), draft)
