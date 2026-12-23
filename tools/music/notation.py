"""Shorthand for writing scores: melodies as text, chords as voicings, and string pads that move by the nearest step."""
from itertools import product

from engine import midi


def tune(text, at=0, shift=0, bar=3):
    """'A4:2 D5:1 | E5:3 | r:3' -> [(beat, beats, midi)]. Every bar must add up."""
    out, b = [], at
    for i, m in enumerate(text.replace('\n', ' ').strip().strip('|').split('|')):
        start = b
        for tok in m.split():
            n, d = tok.split(':')
            if n not in ('r', '~'):
                out.append((b, float(d), midi(n) + shift))
            elif n == '~':  # tie: extend the previous note
                p = out.pop()
                out.append((p[0], p[1] + float(d), p[2]))
            b += float(d)
        assert abs(b - start - bar) < 1e-6, f'bar {i + 1} of "{text[:40]}..." has {b - start} beats'
    return out


def chord(text):
    """Notes with octaves, or bare names when only the pitch class matters."""
    return [midi(n if n[-1].isdigit() else n + '3') for n in text.split()]


def arpeggio(chords, at, pattern, bar=3, step=.5, vel=.4, accent=(1, .8, .86, .82, .9, .78), hold=None, swell=None):
    """Plays each chord's notes in `pattern` order. Indexes past the top note are skipped. Returns pluck notes."""
    out = []
    for i, c in enumerate(chords):
        pat = pattern[i % len(pattern)] if isinstance(pattern[0], (list, tuple)) else pattern
        for k, idx in enumerate(pat):
            if idx is None:
                continue
            for j in idx if isinstance(idx, tuple) else (idx,):
                if j < len(c):
                    b = at + i * bar + k * step
                    v = vel * accent[k % len(accent)] * (swell(b) if swell else 1)
                    out.append((b + (.03 * j if isinstance(idx, tuple) else 0), hold or (bar - k * step), c[j], v))
    return out


def pad(chords, at, ranges, bar=3, avoid_low_seconds=True, start=None):
    """Lead `len(ranges)` voices through the chords with the least movement. Common tones are tied across bars.

    chords: list of (tones, bars) where tones are midi notes whose pitch classes may be used: bass first,
    then the two that must sound.
    """
    lines = [[] for _ in ranges]
    prev, b = start, at
    for tones, bars in chords:
        pcs = [t % 12 for t in tones]
        must = set(pcs[1:3])
        best = None
        for v in product(*[[n for n in range(lo, hi + 1) if n % 12 in pcs] for lo, hi in ranges]):
            if any(v[i] >= v[i + 1] for i in range(len(v) - 1)):
                continue
            cost = 6 * len(must - {n % 12 for n in v}) + 3 * (len(v) - len({n % 12 for n in v}))
            cost += sum(4 for i in range(len(v) - 1) if v[i + 1] - v[i] < 3 and v[i] < 60 and avoid_low_seconds)
            cost += sum(8 for i in range(len(v)) for j in range(i) if v[i] - v[j] in (1, 13))
            if prev:
                cost += sum(abs(a - c) + (3 if abs(a - c) > 4 else 0) for a, c in zip(v, prev))
            else:
                cost += sum(abs(n - (lo + hi) / 2) * .5 for n, (lo, hi) in zip(v, ranges))
            if best is None or cost < best[0]:
                best = (cost, v)
        for line, n in zip(lines, best[1]):
            if line and line[-1][2] == n and abs(line[-1][0] + line[-1][1] - b) < 1e-6 and line[-1][1] < 3 * bar:
                p = line.pop()
                line.append((p[0], p[1] + bars * bar, n))
            else:
                line.append((b, bars * bar, n))
        prev, b = best[1], b + bars * bar
    return lines
