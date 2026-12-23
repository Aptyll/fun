"""A small offline orchestra: plays recorded instrument samples from a score and mixes them in a synthetic hall.

Sustained instruments (strings, horn, winds) get their loudness flattened on load, so the score alone shapes
every swell. Notes in a line overlap and skip the bow or breath attack, which is what makes them sound joined.
"""
import glob
import os
import re
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
from functools import lru_cache
from multiprocessing import get_context

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 48000
SAMPLES = os.environ.get('MUSIC_SAMPLES', os.path.expanduser('~/.cache/fun-music'))
SF2 = os.environ.get('MUSIC_SF2', '/usr/share/sounds/sf2/MuseScore_General_Full.sf2')
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    """'F#4' -> 66. Middle C is C4."""
    m = re.fullmatch(r'([A-G])([#bs]?)(-?\d)', name)
    return 12 * (int(m[3]) + 1) + NAMES[m[1]] + {'#': 1, 's': 1, 'b': -1, '': 0}[m[2]]


def db(x):
    return 10 ** (x / 20)


# ------------------------------------------------------------------ time
class Clock:
    """Maps beats to seconds. `points` is [(beat, bpm)], eased between points, so ritardandi are smooth."""

    def __init__(self, points, end, lead=0.0):  # lead: silence before beat 0
        self.b = np.arange(0, end + 24, 1 / 48)
        bpm = np.interp(self.b, [p[0] for p in points], [p[1] for p in points])
        bpm = uniform_filter1d(bpm, 48, mode='nearest')
        self.t = np.concatenate([[0], np.cumsum(60 / bpm / 48)])[:-1] + lead

    def __call__(self, beat):
        return np.interp(beat, self.b, self.t)


class Curve:
    """Piecewise smooth automation in beats: [(beat, value)]."""

    def __init__(self, points):
        self.x, self.y = zip(*points) if isinstance(points, list) else ((0,), (points,))

    def __call__(self, beat):
        x, y = np.asarray(self.x, float), np.asarray(self.y, float)
        if len(x) == 1:
            return np.full(np.shape(beat), y[0]) if np.ndim(beat) else float(y[0])
        i = np.clip(np.searchsorted(x, beat, 'right') - 1, 0, len(x) - 2)
        u = np.clip((beat - x[i]) / np.maximum(1e-6, x[i + 1] - x[i]), 0, 1)
        return y[i] + (y[i + 1] - y[i]) * u * u * (3 - 2 * u)


# ------------------------------------------------------------------ samples
def pitch_of(x, near):
    """Exact pitch in semitones, searched within a semitone of the labelled note."""
    a, b = (int(.4 * SR), int(2.2 * SR)) if len(x) > 1.2 * SR else (int(.03 * SR), len(x))
    y = x[a:b]
    n = 1 << 19
    s = np.log1p(200 * (lambda q: q / q.max())(np.abs(np.fft.rfft(y * np.hanning(len(y)), n))))
    c = near + np.arange(-70, 71) / 100
    f = 440 * 2 ** ((c - 69) / 12)
    score = sum(np.interp(f * h, np.arange(len(s)) * SR / n, s) * .8 ** h for h in range(1, 8) if f[-1] * h < SR / 2)
    return c[int(np.argmax(score))]


class Zone:
    __slots__ = ('x', 'note', 'layer', 'start', 'label')

    def __init__(self, path, note, layer, sustain, tune):
        x, sr = sf.read(path, dtype='float32', always_2d=True)
        if sr != SR:
            fr = Fraction(SR, sr)
            x = signal.resample_poly(x, fr.numerator, fr.denominator, axis=0).astype('f4')
        if x.shape[1] == 1:
            x = np.repeat(x, 2, 1)
        x -= x.mean(0)
        m = x.mean(1)
        # stereo recordings can cancel in mono, so level is measured on both channels
        e = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(.05 * SR)) + 1e-14)
        on = int(np.argmax(e > e.max() * .02))
        self.start = 0
        if sustain:
            slow = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(.35 * SR)) + 1e-14)
            peak = np.percentile(slow, 90)
            first = int(np.argmax(slow > peak * .30))
            last = len(slow) - int(np.argmax(slow[::-1] > peak * .35))
            x = x[on:last] * (db(-20) / np.maximum(slow[on:last], peak * .22))[:, None] ** 1.0
            self.start = max(0, first - on)
        else:
            x = x[max(0, on - 24):]
        self.x, self.layer = x.astype('f4'), layer
        self.note, self.label = pitch_of(m, note) if tune else float(note), note


class Sampler:
    """`spec`: list of (glob, regex giving note name, octave shift, layer or None to read group 2)."""

    def __init__(self, pattern, regex, octave=0, sustain=True, tune=True, layers=None, attack=.09, release=.22,
                 legato=(.10, .16), skip=.12, blend=0.0, width=1.0, takes=1, cents=None):
        self.args = (pattern, regex, octave, sustain, tune, layers)
        self.sustain, self.attack, self.release, self.legato, self.skip = sustain, attack, release, legato, skip
        self.blend, self.width, self.takes = blend, width, takes  # takes: recordings of each note to alternate between
        self.cents = cents or {}  # known tuning of each labelled note, for sounds too noisy to measure
        self._zones = None
        self._cache = {}

    @property
    def zones(self):
        if self._zones is None:
            pattern, regex, octave, sustain, tune, layers = self.args
            self._zones = []
            for p in sorted(glob.glob(os.path.join(SAMPLES, pattern))):
                m = re.search(regex, os.path.basename(p))
                if not m:
                    continue
                layer = layers[m[2]] if layers else 1.0
                if layer is None:
                    continue
                self._zones.append(Zone(p, midi(m[1]) + 12 * octave, layer, sustain, tune))
            for z in self._zones:
                z.note += self.cents.get(z.label, 0) / 100
            if not self._zones:
                raise SystemExit(f'No samples for {pattern} in {SAMPLES}. Run tools/music/fetch_samples.sh first.')
        return self._zones

    def pick(self, note, dyn, rank=0):
        # a semitone of stretch costs as much as a small mismatch in playing strength
        want = min((abs(z.note - note) + 14 * abs(z.layer - dyn), z.layer) for z in self.zones)[1]
        c = sorted((z for z in self.zones if z.layer == want), key=lambda z: abs(z.note - note) + (.01 if z.note < note else 0))
        if self.takes > 1:
            c = [z for z in c if z.label == c[0].label]
            return c[rank % len(c)]
        return c[min(rank, len(c) - 1)]

    def pitched(self, z, note, cents=0):
        key = (id(z), round(note * 100 + cents))
        if key not in self._cache:
            ratio = 2 ** ((note + cents / 100 - z.note) / 12)
            fr = Fraction(1 / ratio).limit_denominator(1500)
            x = z.x if abs(ratio - 1) < 2e-4 else signal.resample_poly(z.x, fr.numerator, fr.denominator, axis=0).astype('f4')
            self._cache[key] = (x, int(z.start / ratio))
        return self._cache[key]


@lru_cache(None)
def strike(path):
    """An unpitched recording, trimmed to its first sound and brought to a common peak."""
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    if sr != SR:
        fr = Fraction(SR, sr)
        x = signal.resample_poly(x, fr.numerator, fr.denominator, axis=0).astype('f4')
    x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
    pk = np.abs(x).max(1)
    x = x[max(0, int(np.argmax(pk > pk.max() * .03)) - 24):] / pk.max()
    r = min(len(x), int(.1 * SR))
    x[-r:] *= np.linspace(1, 0, r)[:, None]
    return x.astype('f4')


def tile(x, start, n):
    """n samples from `start`, looping the steady middle with long equal-power crossfades when the recording is short."""
    seg = x[start:start + n]
    if len(seg) >= n:
        return seg.copy()
    a, b = start + int(.25 * (len(x) - start)), len(x) - int(.03 * SR)
    fade = min(int(.5 * SR), (b - a) // 3)
    w = np.sin(np.linspace(0, np.pi / 2, fade))[:, None]
    out = x[start:b].copy()
    while len(out) < n:
        nxt = x[a:b]
        out[-fade:] = out[-fade:] * w[::-1] + nxt[:fade] * w
        out = np.concatenate([out, nxt[fade:]])
    return out[:n]


# ------------------------------------------------------------------ playing
_task = None


def _run(i):
    return _task[0](_task[1][i])


def spread(fn, items):
    """map() over forked workers. They inherit the work through memory, so nothing large is copied to them."""
    global _task
    _task = fn, list(items)
    with ProcessPoolExecutor(os.cpu_count(), mp_context=get_context('fork')) as ex:
        yield from ex.map(_run, range(len(_task[1])))


class Stage:
    """Holds one stereo stem per instrument."""

    def __init__(self, clock, end_beat, tail=7.0, seed=7):
        self.clock, self.n, self.seed = clock, int((clock(end_beat) + tail) * SR), seed
        self.stems, self.notes, self.jobs = {}, [], []

    # Parts are queued while the score is written, then performed side by side, one process per processor core.
    def line(self, name, inst, notes, dyn, **kw):
        self._queue('_line', name, inst, notes, dyn, **kw)

    def pluck(self, name, inst, notes, **kw):
        self._queue('_pluck', name, inst, notes, **kw)

    def soundfont(self, name, program, notes, **kw):
        self._queue('_soundfont', name, program, notes, **kw)

    def drum(self, name, hits):
        """Unpitched percussion: [(beat, what, strength 0..1)], with names from KIT."""
        self.jobs.append(('_drum', name, None, hits, (), {}, self.seed * 1000 + len(self.jobs)))

    def glow(self, name, notes, dyn, **kw):
        self._queue('_glow', name, None, notes, dyn, **kw)

    def _queue(self, how, name, inst, notes, *a, **kw):
        self.notes += [(name, *n[:3]) for n in notes]
        self.jobs.append((how, name, inst, notes, a, kw, self.seed * 1000 + len(self.jobs)))

    def perform(self):
        order = sorted(self.jobs, key=lambda j: -len(j[3]))
        for name, i, x in spread(self._do, order):
            self.stem(name)[i:i + len(x)] += x
        return self

    def _do(self, job):
        how, name, inst, notes, a, kw, seed = job
        self.stems, self.rng = {}, np.random.default_rng(seed)  # a private copy: this runs in a forked worker
        getattr(self, how)(name, PLAYERS.get(inst, inst), notes, *a, **kw)
        x = self.stem(name)
        used = np.flatnonzero(np.abs(x).max(1) > 0)
        i, j = (used[0], used[-1] + 1) if len(used) else (0, 0)
        return name, i, x[i:j]

    def stem(self, name):
        return self.stems.setdefault(name, np.zeros((self.n, 2), 'f4'))

    def add(self, name, x, at):
        s, i = self.stem(name), int(at)
        if i < 0:
            x, i = x[-i:], 0
        n = min(len(x), self.n - i)
        if n > 0:
            s[i:i + n] += x[:n]

    def _line(self, name, inst, notes, dyn, shape=.16, early=.05, loose=.010):
        """A sung line. notes: [(beat, beats, midi)]; touching notes are joined. dyn: Curve in beats, 0..1."""
        notes = sorted(notes)
        for i, (b, d, p) in enumerate(notes):
            prev = i and abs(notes[i - 1][0] + notes[i - 1][1] - b) < .02
            nxt = i + 1 < len(notes) and abs(b + d - notes[i + 1][0]) < .02
            same = prev and notes[i - 1][2] == p
            j = self.rng.normal(0, loose)
            t0, t1 = self.clock(b) + j - early, self.clock(b + d) - (early if nxt else .03)
            fin = (inst.legato[0] if prev and not same else inst.attack)
            fout = inst.legato[1] if nxt else inst.release
            n = int((t1 - t0 + fout) * SR)
            beats = np.interp(np.arange(n) / SR + t0, self.clock.t, self.clock.b)
            level = dyn(beats)
            # long notes breathe: swell to the middle, ease off at the end; higher notes carry a little more
            u = np.clip((beats - b) / d, 0, 1)
            amount = shape * min(1.0, (t1 - t0) / 1.6)
            g = np.clip(level, 0, 1.2) ** 1.5 * (1 - amount + amount * 1.6 * np.sin(np.pi * u ** .8))
            env = np.ones(n)
            a = min(int(fin * SR), n // 2)
            env[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** (1.0 if prev else 1.6)
            r = min(int(fout * SR), n - a)
            env[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** (1.0 if nxt else 1.7)
            mean = float(np.mean(level))
            out = 0
            for rank, gain, cents in ((0, 1.0, 0), (1, inst.blend, 5)) if inst.blend else ((0, 1.0, 0),):
                z = inst.pick(p, mean, rank)
                x, st = inst.pitched(z, p, cents)
                offset = st + int((inst.skip if prev else 0) * SR) + int(self.rng.uniform(0, .05) * SR) * bool(prev or rank)
                y = tile(x, min(offset, max(0, len(x) - SR)), n)
                out = out + gain * (y[:, ::-1] if rank else y)
            self.add(name, (out * (g * env)[:, None]).astype('f4'), t0 * SR)

    def _pluck(self, name, inst, notes, loose=.006, ring=None, release=.35):
        """Struck or plucked notes: [(beat, beats, midi, velocity 0..1)]. `ring` lifts the pedal at those beats."""
        lifts = np.asarray(sorted(ring)) if ring is not None else None
        for i, (b, d, p, v) in enumerate(notes):
            v = float(np.clip(v * (1 + self.rng.normal(0, .035)), .03, 1))
            end = b + d
            if lifts is not None:
                k = np.searchsorted(lifts, b + .05)
                end = max(end, lifts[k]) if k < len(lifts) else end + 12
            t0, t1 = self.clock(b) + self.rng.normal(0, loose), self.clock(end) + .06
            z = inst.pick(p, v, i if inst.takes > 1 else 0)
            x, _ = inst.pitched(z, p)
            n = min(len(x), int((t1 - t0 + release) * SR))
            y = x[:n].copy()
            r = min(int(release * SR), n)
            hold = n - r
            if n < len(x):
                y[hold:] *= (np.exp(-5 * np.linspace(0, 1, r)) * (1 - np.linspace(0, 1, r)))[:, None]
            # between recorded layers, volume follows the played strength
            self.add(name, y * (v ** 1.35 / max(.05, z.layer) ** .75), t0 * SR)

    def _drum(self, name, inst, hits, loose=.004):
        for i, (b, what, v) in enumerate(hits):
            pattern, gain, swells = KIT[what]
            files = sorted(glob.glob(os.path.join(SAMPLES, pattern)))
            if not files:
                raise SystemExit(f'No samples for {pattern} in {SAMPLES}. Run tools/music/fetch_samples.sh first.')
            x = strike(files[i % len(files)])
            v = float(np.clip(v * (1 + self.rng.normal(0, .04)), .02, 1.1))
            # softer strokes are duller as well as quieter
            y = x if v > .85 else lowpass(x, 1200 + 13000 * v ** 1.6).astype('f4')
            lead = int(np.argmax(uniform_filter1d((x ** 2).mean(1), int(.12 * SR)))) if swells else 0  # a swell peaks on its beat
            self.add(name, y * np.float32(db(gain) * v ** 1.5), (self.clock(b) + self.rng.normal(0, loose)) * SR - lead)

    def _glow(self, name, inst, notes, dyn, rise=1.4, fall=2.2):
        """The one invented sound: soft glass-like tones that shimmer slowly, for the machinery and the portal."""
        for b, d, p in notes:
            t0, t1 = self.clock(b) - .25, self.clock(b + d)
            n = int((t1 - t0 + fall) * SR)
            t = np.arange(n) / SR
            env = np.minimum(1, t / rise)
            env = np.sin(env * np.pi / 2) ** 2 * np.where(t > t1 - t0, np.cos(np.clip((t - t1 + t0) / fall, 0, 1) * np.pi / 2) ** 2, 1)
            level = dyn(np.interp(t + t0, self.clock.t, self.clock.b)) ** 1.5
            f, y = 440 * 2 ** ((p - 69) / 12), np.zeros((n, 2))
            for h, g in ((1, 1), (2, .28), (3, .10), (4, .05), (6, .015)):
                for c, cents in ((0, -3.5), (1, 3.5), (0, 1.2), (1, -1.2)):
                    ph, rate = self.rng.uniform(0, 6.28, 2), self.rng.uniform(.07, .19)
                    y[:, c] += g * (.75 + .25 * np.sin(6.28 * rate * t + ph[0])) * np.sin(2 * np.pi * f * h * 2 ** (cents / 1200) * t + ph[1])
            self.add(name, (.05 * y * (env * level)[:, None]).astype('f4'), t0 * SR)

    def _soundfont(self, name, program, notes, loose=.006, bank=0, channel=0):
        """Same note format as pluck, played by FluidSynth without its own reverb."""
        import mido
        mid = mido.MidiFile(ticks_per_beat=1000)
        tr = mido.MidiTrack()
        mid.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=1000000))
        tr.append(mido.Message('control_change', channel=channel, control=0, value=bank))
        tr.append(mido.Message('program_change', channel=channel, program=program))
        tr.append(mido.Message('control_change', channel=channel, control=7, value=110))
        ev, played = [], []
        for b, d, p, v in notes:
            v = float(np.clip(v * (1 + self.rng.normal(0, .04)), .05, 1))
            t0 = max(0, self.clock(b) + self.rng.normal(0, loose))
            t1 = max(t0 + .05, self.clock(b + d))
            played.append([t0, t1, p, int(v * 126) + 1])
        # a string struck again must be released first, or the late release would silence the new note
        coming = {}
        for q in sorted(played, reverse=True):
            q[1] = min(q[1], coming.get(q[2], 1e9) - .012)
            coming[q[2]] = q[0]
            ev += [(q[0], 1, q[2], q[3]), (max(q[1], q[0] + .02), 0, q[2], 0)]
        last = 0
        for t, on, p, v in sorted(ev):
            tick = int(t * 1000)
            tr.append(mido.Message('note_on' if on else 'note_off', channel=channel, note=p, velocity=v, time=tick - last))
            last = tick
        with tempfile.TemporaryDirectory() as td:
            mid.save(td + '/a.mid')
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-O', 'float',
                            '-T', 'wav', '-F', td + '/a.wav', SF2, td + '/a.mid'], check=True, stdout=subprocess.DEVNULL)
            x, _ = sf.read(td + '/a.wav', dtype='float32', always_2d=True)
        self.add(name, x, 0)


# ------------------------------------------------------------------ hall and mix
@lru_cache(None)
def hall(rt_low=3.0, rt_mid=2.5, rt_high=1.35, predelay=.028, seed=3):
    """A smooth concert hall: noise decaying at a different rate in each band, plus a few soft early reflections."""
    rng = np.random.default_rng(seed)
    n = int(SR * 4.2)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    edges = [90, 250, 600, 1400, 3000, 6000, 11000]
    rts = [rt_low, (rt_low + rt_mid) / 2, rt_mid, rt_mid * .92, (rt_mid + rt_high) / 2, rt_high]
    gains = [.75, 1, 1, .85, .6, .34]
    for lo, hi, rt, g in zip(edges, edges[1:], rts, gains):
        sos = signal.butter(2, [lo, hi], 'band', fs=SR, output='sos')
        v = signal.sosfilt(sos, rng.normal(size=(n, 2)), axis=0)
        out += v * (g * 10 ** (-3 * t / rt))[:, None]
    out *= (1 - np.exp(-t / .018))[:, None]
    for d, g in ((.011, .5), (.019, -.42), (.027, .36), (.037, .3), (.049, -.22), (.063, .18)):
        for c in (0, 1):
            k = int((d * (1 + .13 * c)) * SR)
            out[k:k + 40, c] += g * np.hanning(40) * np.abs(out).max() * .6
    out = np.concatenate([np.zeros((int(predelay * SR), 2)), out])
    return (out / np.sqrt((out ** 2).sum(0).mean())).astype('f4')


def shelf(x, f, gain, kind):
    """First-order style tilt: boosts or cuts below or above f by `gain` dB."""
    sos = signal.butter(1, f, 'low' if kind == 'low' else 'high', fs=SR, output='sos')
    return x + (db(gain) - 1) * signal.sosfilt(sos, x, axis=0)


def bell(x, f, gain, q=1.0):
    a, w = db(gain / 2), 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a, -2 * np.cos(w), 1 - al * a])
    c = np.array([1 + al / a, -2 * np.cos(w), 1 - al / a])
    return signal.lfilter(b / c[0], c / c[0], x, axis=0)


def highpass(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def lowpass(x, f, order=1):
    return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)


def place(x, pan=0.0, width=1.0):
    """Pan -1..1 with equal power, and scale stereo width."""
    m, s = x.mean(1), (x[:, 0] - x[:, 1]) / 2 * width
    a = (pan + 1) * np.pi / 4
    return np.stack([(m + s) * np.cos(a), (m - s) * np.sin(a)], 1) * np.sqrt(2)


def loudness(x):
    """Integrated loudness in LUFS (ITU-R BS.1770, coefficients for 48 kHz)."""
    k = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585],
                  [1, -2, 1, 1, -1.99004745483398, .99007225036621]])
    p = np.concatenate([[0], np.cumsum(sum(signal.sosfilt(k, x[:, c]) ** 2 for c in (0, 1)))])
    hop, win = SR // 10, SR * 4 // 10
    e = (p[win::hop] - p[:-win:hop][:len(p[win::hop])]) / win
    lk = -.691 + 10 * np.log10(e + 1e-15)
    lk_gate = -.691 + 10 * np.log10(e[lk > -70].mean()) - 10
    return -.691 + 10 * np.log10(e[(lk > -70) & (lk > lk_gate)].mean())


def mix(stage, desk, balance, ride=((0, 0),), only=None):
    """desk: {stem: dict(pan, width, send dB, eq)}, balance: {stem: LUFS while playing} -> (mix, dry stems).
    `only` picks the stems of one layer, for music whose layers are switched in the game."""
    def channel(name):
        d = desk[name]
        y = d['eq'](stage.stems[name].astype('f8'))
        return (place(y, d.get('pan', 0), d.get('width', 1)) * db(balance[name] - loudness(y))).astype('f4')

    names = [k for k in stage.stems if only is None or k in only]
    parts = dict(zip(names, spread(channel, names)))
    dry = sum(parts.values())
    wet = sum(y * np.float32(db(desk[k].get('send', -12))) for k, y in parts.items())
    ir = hall()
    rev = np.stack(list(spread(lambda c: signal.oaconvolve(wet[:, c], ir[:, c])[:stage.n], (0, 1))), 1)
    y = dry + highpass(rev, 130)
    # section faders glide over about two seconds
    g = np.interp(np.arange(stage.n) / SR, [stage.clock(b) for b, _ in ride], [v for _, v in ride])
    return y * db(uniform_filter1d(g, 2 * SR))[:, None], parts


def master(x, lufs=-20.0, ceiling=-1.5):
    """Gentle levelling of the loudest passages, a loudness target, then a look-ahead peak limiter."""
    x = highpass(x, 28)
    return (x * levels(x, lufs, ceiling)[:, None]).astype('f4')


def levels(x, lufs, ceiling=-1.5):
    """The gain curve master() applies, so layers of one piece can share it."""
    dry = x
    e = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(.4 * SR)) + 1e-12)
    over = np.maximum(1, e / np.percentile(e, 80))
    gain = uniform_filter1d(over ** -.25, int(.2 * SR))
    gain = gain * db(lufs - loudness(dry * gain[:, None]))
    x = dry * gain[:, None]
    c, pk, w = db(ceiling), np.abs(x).max(1), int(.006 * SR)
    if pk.max() > c:
        g = np.minimum(1, c / np.maximum(maximum_filter1d(pk, 2 * w + 1), 1e-9))
        gain = gain * uniform_filter1d(g, w)
    return gain


# ------------------------------------------------------------------ the players
# (?!...) skips recordings where the section drifts audibly out of tune, or that are mislabelled.
STR = dict(release=.45, legato=(.13, .24), blend=.55)
PLAYERS = {
    'violins': Sampler('vsco2/Strings/Violin Section/susVib/*.wav', r'susVib_(?!D5_v2|B2_v2)([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v2': .75}, attack=.22, skip=.35, **STR),
    'cellos': Sampler('vsco2/Strings/Cello Section/susvib/*.wav', r'susvib_(?!F2_v|E3_v3)([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v3': .85}, attack=.18, skip=.3, **STR),
    'basses': Sampler('orchestra/basses/*.mp3', r'^([A-G]s?\d)', attack=.16, release=.5, legato=(.12, .22), skip=.2),
    'horn': Sampler('vsco2/Brass/F Horn/sus/*.wav', r'sus_(?!A0)([A-G]#?\d)_(v\d)', 1, layers={'v1': .2, 'v2': .5, 'v3': .8, 'v4': None}, attack=.09, release=.3, legato=(.07, .13), skip=.15),
    'flute': Sampler('orchestra/flute/*.mp3', r'^([A-G]s?\d)', attack=.05, release=.2, legato=(.05, .09), skip=.12),
    'oboe': Sampler('orchestra/oboe/*.mp3', r'^([A-G]s?\d)', attack=.05, release=.18, legato=(.05, .09), skip=.12),
    'clarinet': Sampler('orchestra/clarinet/*.mp3', r'^([A-G]s?\d)', attack=.06, release=.2, legato=(.05, .09), skip=.12),
    # shorter bows and more breath, for fast music
    'violins quick': Sampler('vsco2/Strings/Violin Section/susVib/*.wav', r'susVib_(?!D5_v2|B2_v2)([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v2': .75}, attack=.07, release=.28, legato=(.06, .11), skip=.35, blend=.55),
    'violins edge': Sampler('orchestra/violins/*.mp3', r'^([A-G]s?\d)-(\w)', layers={'p': .45, 'f': .85}, attack=.03, release=.22, legato=(.04, .08), skip=.05),
    'cellos quick': Sampler('vsco2/Strings/Cello Section/susvib/*.wav', r'susvib_(?!F2_v|E3_v3)([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v3': .85}, attack=.07, release=.28, legato=(.06, .11), skip=.3, blend=.55),
    'horns': Sampler('vsco2/Brass/F Horn/sus/*.wav', r'sus_(?!A0)([A-G]#?\d)_(v\d)', 1, layers={'v1': .2, 'v2': .5, 'v3': .8, 'v4': None}, attack=.05, release=.25, legato=(.05, .09), skip=.12, blend=.7),
    'trombones': Sampler('vsco2/Brass/Tenor Trombone/sus/*.wav', r'sus_([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v2': .55, 'v3': .85}, attack=.05, release=.25, legato=(.05, .09), skip=.12, blend=.5),
    'tuba': Sampler('vsco2/Brass/Tuba/sus/*.wav', r'sus_([A-G]#?\d)_(v\d)', 1, layers={'v1': .3, 'v2': .55, 'v3': .85}, attack=.05, release=.25, legato=(.05, .09), skip=.12),
    'trumpets': Sampler('orchestra/trumpet/*.mp3', r'^([A-G]s?\d)', attack=.03, release=.2, legato=(.04, .08), skip=.1, blend=.5),
    'bassoon': Sampler('orchestra/bassoon/*.mp3', r'^([A-G]s?\d)', attack=.05, release=.18, legato=(.05, .09), skip=.12),
    'short strings': Sampler('vsco2/Strings/Cello Section/spic/*.wav', r'spic_([A-G]#?\d)_(v\d)', 1, sustain=False, tune=False, layers={'v1': .35, 'v2': .75}, takes=2),
    'pizzicato': Sampler('orchestra/celliPizz/*.mp3', r'^([A-G]s?\d)', sustain=False),
    'pizzicato high': Sampler('orchestra/violinsPizz/*.mp3', r'^([A-G]s?\d)', sustain=False),
    'timpani': Sampler('orchestra/timpani/*.mp3', r'^([A-G]s?\d)', sustain=False, tune=False, cents={41: 46, 47: -16, 49: 49, 52: 44, 55: -44}),
    'timpani roll': Sampler('orchestra/timpaniRoll/*.mp3', r'^([A-G]s?\d)', sustain=False, tune=False, cents={42: -29, 45: -24, 48: -34, 49: 11, 52: 6}),
    'marimba': Sampler('orchestra/marimba/*.mp3', r'^([A-G]s?\d)', sustain=False),
    'harp': Sampler('orchestra/harp/*.mp3', r'^([A-G]s?\d)', sustain=False),
    'glock': Sampler('orchestra/glockenspiel/*.mp3', r'^([A-G]s?\d)', sustain=False),
    'piano': Sampler('piano/*.ogg', r'^([A-G]#?\d)v(\d+)', sustain=False, tune=False,
                     layers={'3': .2, '5': .34, '7': .48, '9': .62, '11': .78}),
}
# Unpitched percussion: files that take turns, level in dB, and whether the sound swells towards its beat.
KIT = {
    'boom': ('vsco2/VSCO 1 Percussion/drums/bass/bdrum_ff*.wav', 0, False),
    'thud': ('vsco2/VSCO 1 Percussion/drums/bass/bdrum_mp*.wav', -2, False),
    'snare': ('orchestra/snare/hit*.mp3', -3, False),
    'roll': ('orchestra/snareRoll/*.mp3', -8, False),
    'crash': ('orchestra/cymbal/crash*.mp3', -5, False),
    'swell': ('orchestra/cymbal/swell*.mp3', -4, True),
    'triangle': ('orchestra/triangle/hit*.mp3', -8, False),
    'tick': ('orchestra/triangle/muted*.mp3', -8, False),
    'wood': ('orchestra/woodblock/hit*.mp3', -6, False),
}
