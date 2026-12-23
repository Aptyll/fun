"""Builds every sound effect and packs them into src/audio/bank: effects.mp3 with effects.json, and one file for each enemy
(foes/<name>.mp3, all listed in foes.json), so that a map only loads the enemies it has.

  tools/sounds/fetch_samples.sh
  python3 tools/sounds/build.py            # needs numpy, scipy and ffmpeg
  python3 tools/sounds/build.py foes       # only the enemies (or: effects)
  python3 tools/sounds/build.py --wav DIR  # also writes each take as a wav, for listening
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np
from scipy import signal

from kit import SR, fade, high
from recipes import SOUNDS

OUT = os.path.join(os.path.dirname(__file__), '../../src/audio/bank')
GAP, LEAD = .06, .1  # seconds of quiet between takes, and before the marker click
PEAK = .8


def weigh(x):
    """BS.1770 weighting, so levels follow the ear instead of the meter."""
    b, a = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], signal.lfilter(b, a, x))


def loudness(x, window=.1):
    """Loudness of the loudest stretch, in LUFS."""
    p = np.concatenate([weigh(x), np.zeros(int(window * SR))]) ** 2
    c = np.cumsum(p)
    n = int(window * SR)
    return -.691 + 10 * np.log10(max(1e-12, (c[n:] - c[:-n]).max() / n))


SHARP, HISS = .16, .03  # how much of what the ear hears may lie above 3 and above 6 kHz


def sharpness(x):
    """Shares of the A-weighted energy above 3 and above 6 kHz: 0 is dull, .5 is a hiss."""
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1) ** 2
    a = (12194 ** 2 * f ** 2 / ((f + 20.6 ** 2) * np.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2))) ** 2
    e = np.abs(np.fft.rfft(x)) ** 2 * a
    return e[f > 3000 ** 2].sum() / e.sum(), e[f > 6000 ** 2].sum() / e.sum()


def warm(x):
    """Noah heard the first version as static and very sharp. Rounds a sound off, only as far as it takes to stay under the limits."""
    y, hz = x, 9000
    while hz > 1200:
        a, b = sharpness(y)
        if a <= SHARP and b <= HISS:
            break
        y, hz = signal.sosfilt(signal.butter(2, hz, fs=SR, output='sos'), x), hz * .9
    return y


def finish(x):
    """Rounds off what is too sharp, removes rumble and silence, and makes sure both ends are at zero."""
    x = high(warm(np.asarray(x, float)), 28)
    a = np.abs(x)
    end = len(x) - np.argmax(a[::-1] > a.max() * .008)
    x = x[:end].copy()
    x[:96] *= np.linspace(0, 1, 96) ** 2
    n = min(len(x) // 3, int(.03 * SR))
    x[-n:] *= fade(n)
    return x * PEAK / a.max()


def pack(sounds, to, wavs):
    """Writes the takes of `sounds` one after another into one mp3 and returns where each is."""
    # players add a little silence before an mp3. A click at a known place lets the game measure and undo it.
    tape = [np.zeros(int(LEAD * SR)), np.concatenate([[.9, -.9, .9, -.9], np.zeros(int(.1 * SR) - 4)])]
    at, bank = sum(map(len, tape)), {}
    for name, s in sounds.items():
        takes = []
        for k in range(s['takes']):
            x = finish(s['fn'](k))
            gain = s['level'] - loudness(x)  # dB that brings this take to its level
            takes.append([round(at / SR, 4), round(len(x) / SR, 3), round(gain, 1)])
            tape += [x, np.zeros(int(GAP * SR))]
            at += len(tape[-1]) + len(x)
            if wavs:
                os.makedirs(wavs, exist_ok=True)
                with wave.open(f'{wavs}/{name}.{k + 1}.wav', 'wb') as w:
                    w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
                    w.writeframes((x * 32767).astype('<i2').tobytes())
        bank[name] = {'takes': takes, **{k: v for k, v in s.items() if k not in ('fn', 'takes', 'level')}}
    pcm = np.concatenate(tape).astype('f4').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', to], input=pcm, check=True)
    print(f'{os.path.basename(to)}: {len(bank)} sounds, {sum(len(b["takes"]) for b in bank.values())} takes, {at / SR:.0f} s, {os.path.getsize(to) / 1000:.0f} kB')
    return bank


def index(bank, to):
    with open(to, 'w') as f:
        rows = ',\n'.join(f'  {json.dumps(n)}: {json.dumps(b)}' for n, b in bank.items())
        f.write(f'{{\n{rows}\n}}\n')


def owner(name):
    """The enemy or power a sound belongs to: warn.scrapjaw.bite and enemy.step.scrapjaw are both the Scrapjaw's."""
    return name.split('.')[2 if '.step.' in name else 1]


def main():
    wavs = sys.argv[sys.argv.index('--wav') + 1] if '--wav' in sys.argv else None
    os.makedirs(f'{OUT}/foes', exist_ok=True)
    everything = dict(SOUNDS)
    import foes, harbour, powers, snuffer  # noqa: F401, E401  add the enemies, the later bosses and the powers to SOUNDS
    import foes, harbour, heron, hill, snuffer  # noqa: F401, E401  add the enemies and the later bosses to SOUNDS
    if 'foes' not in sys.argv:
        index(pack(everything, f'{OUT}/effects.mp3', wavs), f'{OUT}/effects.json')
    if 'effects' not in sys.argv:
        bank = {}
        for foe in dict.fromkeys(owner(n) for n in SOUNDS if n not in everything):
            bank |= pack({n: s for n, s in SOUNDS.items() if n not in everything and owner(n) == foe}, f'{OUT}/foes/{foe}.mp3', wavs)
        index(bank, f'{OUT}/foes.json')


main()
