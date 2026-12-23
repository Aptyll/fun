"""Small tools for shaping recordings: pitch, filters, layering, a little room, and synthesised weight and air."""
import os
import subprocess
from functools import lru_cache

import numpy as np
from scipy import signal

SR = 48000
SAMPLES = os.environ.get('SOUND_SAMPLES', os.path.expanduser('~/.cache/fun-sounds'))


@lru_cache(None)
def src(name):
    """A recording by name, trimmed to where it starts, peak at 1."""
    path = f'{SAMPLES}/earshot/files/{name}.mp3'
    if not os.path.exists(path):
        stem, number = name.rsplit('-', 1)
        path = f'{SAMPLES}/kenney/audio/{number}-{stem}.wav'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4').astype(float)
    a = np.abs(x)
    on, off = np.argmax(a > a.max() * .02), len(a) - np.argmax(a[::-1] > a.max() * .003)
    x = x[max(0, on - 48):off] / a.max()
    x.flags.writeable = False
    return x


def fade(n, power=1.5):
    """A curve from 1 down to 0 over n samples."""
    return np.cos(np.linspace(0, np.pi / 2, n)) ** power


def cut(x, seconds):
    """The first `seconds`, faded out over the second half, so nothing stops dead."""
    n = min(len(x), int(seconds * SR))
    y = x[:n].copy()
    y[n // 2:] *= fade(n - n // 2)
    return y


def skip(x, seconds):
    """Leaves out the first `seconds`, with a short rise so the new start does not click."""
    y = x[int(seconds * SR):].copy()
    y[:144] *= np.linspace(0, 1, 144)
    return y


def late(seconds, x): return np.concatenate([np.zeros(int(seconds * SR)), x])


def mix(*parts):
    out = np.zeros(max(map(len, parts)))
    for p in parts:
        out[:len(p)] += p
    return out


def bend(x, semitones):
    """Changes pitch and length together, like tape."""
    if not semitones:
        return x
    n = len(x) / 2 ** (semitones / 12)
    return signal.resample(np.concatenate([x, np.zeros(512)]), int(n + 512 * n / len(x)))


def _filter(x, kind, hz, order=2): return signal.sosfilt(signal.butter(order, hz, kind, fs=SR, output='sos'), x)
def low(x, hz): return _filter(x, 'low', hz)
def high(x, hz): return _filter(x, 'high', hz)
def band(x, a, b): return _filter(x, 'band', (a, b))
def tilt(x, db): return x + (10 ** (db / 20) - 1) * high(x, 3000)


def thump(start, end, seconds):
    """A falling low tone: the weight of a blow. It is slightly driven, so small speakers can hear it too."""
    n = int(seconds * 2.2 * SR)
    t = np.arange(n) / SR
    f = end + (start - end) * np.exp(-t / (seconds * .28))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (seconds * .55))
    y[:96] *= np.linspace(0, 1, 96)
    y[-480:] *= fade(480)
    return np.tanh(2.2 * y) / np.tanh(2.2)


def air(seconds, start, end, seed):
    """Rushing air whose colour slides from one pitch to another."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    noise = np.random.default_rng(seed).normal(size=n)
    f = start * (end / start) ** t
    wide, narrow = band(noise, start * .5, start * 2.2), band(noise, end * .5, end * 2.2)
    w = np.log(f / start) / np.log(end / start)
    y = (wide * np.cos(w * np.pi / 2) + narrow * np.sin(w * np.pi / 2)) * np.sin(np.pi * t ** .6) ** 2
    return y / np.abs(y).max()


def crackle(seconds, count, lo, hi, seed):
    """Small bits falling: many tiny filtered clicks, thinning out."""
    r = np.random.default_rng(seed)
    y = np.zeros(int(seconds * SR) + 2400)
    for at in np.sort(r.exponential(.33, count)).clip(0, 1):
        n = int(r.uniform(.004, .018) * SR)
        f = r.uniform(lo, hi)
        t = np.arange(n) / SR
        grain = np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t * r.uniform(250, 700)) * r.uniform(.2, 1) * (1 - .7 * at)
        grain[:24] *= np.linspace(0, 1, 24)
        i = int(at * seconds * SR)
        y[i:i + n] += grain * fade(n)
    return y / np.abs(y).max()


NOTE = dict(celesta=72, church_bell=67, tubular_bell=72, crotales=96, harp=72, hand_bell=72, kalimba=72, glockenspiel=84, pizzicato=72, music_box=84, wine_glass=79, vibraphone=65, marimba=72, steel_drum=72, upright_bass=50, nylon_guitar=57, handpan=57, felt_piano=72, warm_keys=60, singing_bowl=57)


@lru_cache(None)
def bell(inst, note, seconds):
    """A recorded note moved to MIDI `note`, ringing for `seconds`."""
    x = bend(src(f'note-{inst}'), note - NOTE[inst])
    n = min(len(x), int(seconds * SR))
    return x[:n] * fade(n, 1.6)


@lru_cache(None)
def _tail():
    r = np.random.default_rng(3)
    t = np.arange(int(.9 * SR)) / SR
    y = band(r.normal(size=len(t)), 250, 5200) * np.exp(-t / .17)
    y[:int(.012 * SR)] = 0
    for ms, g in ((13, 5), (19, 4), (29, 3.2), (41, 2.4)):  # first echoes off nearby stone
        y[int(ms * SR / 1000)] += g
    return y / np.sqrt((y ** 2).sum())


def room(x, wet):
    """Echo of a stone court. `wet` is how much."""
    return np.concatenate([x, np.zeros(len(_tail()) - 1)]) + wet * 1.6 * signal.fftconvolve(x, _tail())


def swell(x, peak=.85):
    """Fades a sound in until `peak` of its length and quickly out after, like something being wound up."""
    t = np.linspace(0, 1, len(x))
    return x * np.where(t < peak, (t / peak) ** 1.4, np.cos((t - peak) / (1 - peak) * np.pi / 2))


def motor(seconds, start, end, seed, teeth=11):
    """An old heavy machine: a low growl that slides in pitch, with the uneven bite of worn gears."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    wobble = low(np.random.default_rng(seed).normal(size=n), 9)
    turn = np.cumsum(start * (end / start) ** t * (1 + .05 * wobble / np.abs(wobble).max())) / SR
    y = sum(np.sin(2 * np.pi * turn * h + h * h) / h ** 1.1 for h in range(1, 14))
    gears = .6 + .4 * np.sin(2 * np.pi * turn / teeth * 2) ** 2
    y = high(low(np.tanh(1.6 * y * gears), 3200), 130)  # small speakers can't play its lowest notes, so its overtones carry it
    return y / np.abs(y).max()
