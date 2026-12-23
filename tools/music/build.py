"""Renders the score to public/music. Usage: python3 build.py [piece ...] [--wav DIR] [--stems DIR]"""
import argparse
import importlib
import os
import subprocess
import tempfile

import numpy as np
import soundfile as sf

from engine import SR, master, mix

PIECES = ['amber_road', 'above_the_mist']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/music')


def step_ride(piece):
    ends = list(piece.at.values())[1:] + [piece.END]
    return [(t, v) for (k, v), e in zip(piece.RIDE, ends) for t in (piece.at[k] + 1, e - 1)]


def render(name, stems=None, wav=None):
    piece = importlib.import_module(name)
    stage = piece.compose()
    x, parts = mix(stage, piece.DESK, piece.BALANCE, step_ride(piece))
    y = master(x)
    fade = int(3 * SR)
    y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    if stems:
        os.makedirs(stems, exist_ok=True)
        np.savez(f'{stems}/{name}.npz', notes=np.array(stage.notes, dtype=object), **{f's_{k}': v for k, v in parts.items()}, t=stage.clock.t, b=stage.clock.b)
    with tempfile.TemporaryDirectory() as td:
        path = f'{wav or td}/{name}.wav'
        os.makedirs(os.path.dirname(path), exist_ok=True)
        sf.write(path, y, SR, subtype='PCM_24')
        os.makedirs(OUT, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-c:a', 'libmp3lame', '-b:a', '160k', f'{OUT}/{name}.mp3'], check=True)
    print(f'{name}: {len(y) / SR:.1f} s, {os.path.getsize(f"{OUT}/{name}.mp3") / 1e6:.1f} MB')


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('pieces', nargs='*', default=PIECES)
    a.add_argument('--wav')
    a.add_argument('--stems')
    o = a.parse_args()
    for p in o.pieces:
        render(p, o.stems, o.wav)
