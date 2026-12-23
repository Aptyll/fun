"""The faint grain of paper behind text, repeating without a seam: public/hud/grain.webp. A dark tone with varying alpha, laid over a flat colour by src/ui/frame.css.
Usage: python3 make_grain.py
"""
import os
import numpy as np
from PIL import Image

N = 480
rnd = np.random.default_rng(7)
f = np.fft.fftfreq(N) * N
r = np.hypot(*np.meshgrid(f, f))
stretched = np.hypot(*np.meshgrid(f, f * 0.22))


def cloud(dist, size):
    """Seamless noise with blots about N/size pixels wide, from 0 to 1."""
    n = np.fft.ifft2(np.fft.fft2(rnd.standard_normal((N, N))) * np.exp(-((dist / size) ** 2))).real
    return (n - n.min()) / (n.max() - n.min())


blots, fibre, fine = cloud(r, 7), cloud(stretched, 40), cloud(r, 130)
alpha = np.clip(0.30 * (blots - 0.45) + 0.16 * (fibre - 0.45) + 0.10 * (fine - 0.5) + 0.05, 0, 0.22)
out = np.zeros((N, N, 4), np.uint8)
out[..., :3] = (122, 74, 38)
out[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(out).save(os.path.join(os.path.dirname(__file__), "..", "..", "public", "hud", "grain.webp"), quality=70, method=6)
