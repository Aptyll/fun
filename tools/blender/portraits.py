"""Pictures of the classes for the screen where a player chooses one: public/classes/<name>.webp, on nothing, with their glow.
Usage: portraits.py DIR [name ...]      DIR holds what classes.py wrote (NAME.png and NAME_glow.png)
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "classes")
NAMES = ("emberblade", "wayfinder", "sage", "forgeheart")
SIZE = (420, 400)


def portrait(folder, name):
    a = np.asarray(Image.open(f"{folder}/{name}.png").convert("RGBA")).astype(np.float32) / 255
    g = Image.open(f"{folder}/{name}_glow.png").convert("RGB")
    h, w = a.shape[:2]
    small = g.resize((w // 4, h // 4))
    halo = sum(np.asarray(small.filter(ImageFilter.GaussianBlur(r)).resize((w, h))).astype(np.float32) / 255 for r in (w // 250, w // 90, w // 30))
    # light has no edge of its own: it adds to the figure, and outside it fades into whatever is behind
    rgb = np.maximum(a[..., :3], np.asarray(g).astype(np.float32) / 255) * a[..., 3:]
    rgb = 1 - (1 - np.clip(rgb, 0, 1)) * (1 - np.clip(halo, 0, 1))
    alpha = np.maximum(a[..., 3], np.clip(halo, 0, 1).max(-1))
    # the paving fades out below the feet, and long weapons at the sides
    x = np.linspace(0, 1, w)
    alpha = alpha * np.clip((0.90 - np.linspace(0, 1, h)) / 0.10, 0, 1)[:, None] * np.clip(np.minimum(x, 1 - x) / 0.06, 0, 1)
    out = np.dstack([np.where(alpha[..., None] > 0, rgb / np.maximum(np.maximum(a[..., 3], np.clip(halo, 0, 1).max(-1)), 1e-3)[..., None], 0), alpha])
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).crop((0, int(h * 0.09), w, int(h * 0.09) + w * SIZE[1] // SIZE[0])).resize(SIZE, Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=84, method=6)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for n in [a for a in sys.argv[2:] if a in NAMES] or NAMES:
        portrait(sys.argv[1], n)
