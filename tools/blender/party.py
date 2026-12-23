"""The frame around a party member: public/hud/member.webp, and their faces: public/hud/face-<class>.webp. Same brass and leaves as hud.py.

MEMBER holds the same numbers as `L` in src/party/frames.ts, in CSS pixels from the top left.
Usage: party.py [--draft]            the frame
       party.py --faces DIR          the faces, from the pictures classes.py wrote to DIR
       party.py --people             the faces of the adventurers: those of their class, in their own cloth (src/adventurers/cast.ts)
"""
import os
import sys

MEMBER = dict(w=112, h=104, ring=(56, 42, 32), level=(56, 76, 11), bar=(12, 100, 90, 8))
FACES = {"emberblade": (500, 330, 112), "wayfinder": (507, 318, 124), "sage": (503, 312, 136), "forgeheart": (500, 330, 120)}  # middle of each face in its picture, and how much around it
HUD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "hud")


def faces(folder):
    import numpy as np
    from PIL import Image, ImageFilter
    size = 176
    for name, (cx, cy, r) in FACES.items():
        box = (cx - r, cy - r, cx + r, cy + r)
        a = np.asarray(Image.open(f"{folder}/{name}.png").convert("RGBA").crop(box)).astype(np.float32) / 255
        g = Image.open(f"{folder}/{name}_glow.png").convert("RGB").crop(box)
        glow = sum(np.asarray(g.filter(ImageFilter.GaussianBlur(k))).astype(np.float32) / 255 for k in (0, 4, 14))
        y, x = np.mgrid[0:2 * r, 0:2 * r] / r - 1
        dusk = np.clip(1.15 - np.hypot(x, y + 0.2), 0.12, 1)[..., None] * np.array([0.42, 0.30, 0.40])  # evening light behind them, so dark hoods keep an outline
        rgb = a[..., :3] * a[..., 3:] + dusk * (1 - a[..., 3:])
        rgb = 1 - (1 - np.clip(rgb * 1.12, 0, 1)) * (1 - np.clip(glow, 0, 1))
        Image.fromarray((rgb * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f"{HUD}/face-{name}.webp", quality=86, method=6)


def people():
    import re
    import numpy as np
    from PIL import Image
    cast = open(os.path.join(HUD, "..", "..", "src", "adventurers", "cast.ts")).read()
    base = np.asarray(Image.open(f"{HUD}/face-emberblade.webp").convert("RGB")).astype(np.float32) / 255
    r, g, b = base[..., 0], base[..., 1], base[..., 2]
    red = np.clip((r - g - np.clip(g - b, 0, 1) * 2.2 - 0.05) / 0.16, 0, 1)[..., None]  # cloth is red all over; gold has more green than blue
    folds = (r / np.median(r[red[..., 0] > 0.9]))[..., None]  # its light and shade
    for name, cloth in re.findall(r"role\('(\w+)', \[[^]]*\], -?\d+, '#(\w{6})'", cast):
        dye = np.array([int(cloth[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
        dye = dye * (0.62 / max(dye.max(), 0.45)) ** 0.6  # small and in a dark ring, dark cloth needs more light
        rgb = base * (1 - red) + np.clip(dye * folds ** 1.15, 0, 1) * red
        Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save(f"{HUD}/face-{name.lower()}.webp", quality=86, method=6)
        print(name, "#" + cloth)


if "--people" in sys.argv:
    people()
    sys.exit()
if "--faces" in sys.argv:
    faces(sys.argv[sys.argv.index("--faces") + 1])
    sys.exit()

import hud as H  # noqa: E402
from hud import *  # noqa: E402,F403

H.Wd, H.Hg = MEMBER["w"], MEMBER["h"]


def member():
    (cx, cy, r), (lx, ly, lr), (x0, x1, y, h) = MEMBER["ring"], MEMBER["level"], MEMBER["bar"]
    p = [cogring(cx, cy, r + 9, r + 3, 18, 0.08, "iron", -0.14), round_(cx, cy, r - 1, r + 7, 0.12, "rail", -0.06, 0.02),
         round_(cx, cy, r - 1, r + 3, 0.2, "brass", 0.0, 0.016, 0.012), round_(cx, cy, r + 4.6, r + 8.4, 0.12, "brass", 0.02, 0.012, 0.01)]
    # health: a groove between two pointed ends, like the bars elsewhere
    p += [slab([(x0 - 7, y + h / 2), (x0 + 1, y - 4), (x1 - 1, y - 4), (x1 + 7, y + h / 2), (x1 - 1, y + h + 4), (x0 + 1, y + h + 4)], 0.06, "rail", -0.1, 0.012),
          slab([(x0, y), (x1, y), (x1, y + h), (x0, y + h)], 0.02, "well", -0.03, 0.0), frame(x0, y, x1, y + h, 2.6, 0.08, "brass", 2, -0.03, 0.009)]
    # one leaf on each side of the level
    p += leaf(lx - 14, ly + 1, 19, -78, "leaforange", 0.06, -10, 41) + leaf(lx + 14, ly + 1, 19, 78, "leafred", 0.06, 10, 42)
    p += [cog(lx, ly, lr + 4, 12, 0.10, "iron", 0.08, 0.1), slab([(lx + math.cos(k * TAU / 40) * lr, ly + math.sin(k * TAU / 40) * lr) for k in range(40)], 0.05, "well", 0.14, 0.0), round_(lx, ly, lr - 1.5, lr + 2.5, 0.16, "brass", 0.14, 0.016, 0.012)]
    return p


if __name__ == "__main__":
    draft, _ = args()
    reset()
    mats()
    member()
    render("/tmp/member-draft.webp" if draft else os.path.join(HUD, "member.webp"), draft)
