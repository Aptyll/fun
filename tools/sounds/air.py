"""Builds the wind, rain and water of the game from recordings: src/audio/ambience/air/*.mp3. Needs numpy, scipy, ffmpeg and fetch_samples.sh.

Each is a ring of short recordings that melt into each other, slowed a little and with the hiss taken off, so it sounds warm and has no seam.
"""
import os
import subprocess

import numpy as np
from scipy import signal

SR = 32000
SRC = os.path.join(os.environ.get('SOUND_SAMPLES', os.path.expanduser('~/.cache/fun-sounds')), 'earshot/files')
OUT = os.path.join(os.path.dirname(__file__), '../../src/audio/ambience/air')
MELT = 1.6  # seconds over which one recording becomes the next
WRAP = .3  # seconds repeated past the end, because an mp3 player adds silence at the ends: the game loops inside them
# name: (recordings, speed, top in Hz)
RINGS = {
    'wind': (['wind-window', 'wind-gale', 'wind-open', 'wind-window', 'wind-gale'], .8, 1600),
    'rain': (['rain-roof', 'rain-tent', 'rain-wood', 'rain-roof'], .85, 2600),
    'stream': (['stream-brook', 'stream-river', 'stream-trickle', 'stream-brook'], .85, 2200),
}


def load(name, speed):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{name}.mp3', '-af', f'asetrate={int(48000 * speed)},aresample={SR}', '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4')[int(.1 * SR):-int(.1 * SR)].astype(float)
    return x / np.sqrt((x ** 2).mean())


def ring(names, speed, top):
    clips, melt = [load(n, speed) for n in names], int(MELT * SR)
    n = sum(len(c) - melt for c in clips)
    out, at, up = np.zeros(n), 0, np.sin(np.linspace(0, np.pi / 2, melt))
    for c in clips:
        c = c.copy()
        c[:melt] *= up
        c[-melt:] *= up[::-1]
        out[(at + np.arange(len(c))) % n] += c
        at += len(c) - melt
    sos = np.vstack([signal.butter(2, top, 'low', fs=SR, output='sos'), signal.butter(2, 70, 'high', fs=SR, output='sos')])
    out = signal.sosfilt(sos, np.tile(out, 2))[n:]
    out *= .1 / np.sqrt((out ** 2).mean())
    return .35 * np.tanh(out / .35)  # no single drop may stand out, or the ear would catch it coming round again


os.makedirs(OUT, exist_ok=True)
rounds = {}
for name, how in RINGS.items():
    x = ring(*how)
    rounds[name] = len(x) / SR
    w = int(WRAP * SR)
    pcm = np.concatenate([x[-w:], x, x[:w]]).astype('f4').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', f'{OUT}/{name}.mp3'], input=pcm, check=True)
    print(f'{name}: {len(x) / SR:.4f} s, {os.path.getsize(f"{OUT}/{name}.mp3") / 1000:.0f} kB')
with open(f'{OUT}/rounds.json', 'w') as f:
    f.write('{ ' + ', '.join(f'"{k}": {v:.6f}' for k, v in rounds.items()) + ' }\n')
