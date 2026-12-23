"""Measures the recordings made by tools/mix.mjs: loudness of each group, sudden jumps, crowding, and how well the watched sounds (warnings) are heard.
Usage: python3 tools/mix_report.py DIR [scene ...]      (needs numpy, scipy)"""
import json
import os
import sys

import numpy as np
from scipy import signal

SR, HOP = 48000, 4800  # loudness is read ten times a second
GROUPS = ['mix', 'music', 'ambience', 'effects', 'interface', 'watched']
BANDS = [60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
# what small laptop speakers lose: nearly everything under about 200 Hz, and some of the very top
LAPTOP = np.vstack([signal.butter(4, 200, 'high', fs=SR, output='sos'), signal.butter(1, 12000, 'low', fs=SR, output='sos')])
db = lambda p: 10 * np.log10(np.maximum(p, 1e-12))


def power(x):
    """BS.1770 weighted power in blocks of a tenth of a second, both sides together."""
    b, a = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    y = signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], signal.lfilter(b, a, x, axis=0), axis=0)
    n = len(y) // HOP
    return (y[:n * HOP] ** 2).reshape(n, HOP, 2).mean(1).sum(1)


def over(p, n):
    """Average over the last n blocks."""
    c = np.cumsum(np.concatenate([np.zeros(n), p]))
    return (c[n:] - c[:-n]) / n


def overall(p):
    """Loudness of the whole, in LUFS, leaving out silence and quiet stretches as the standard does."""
    m = over(p, 4)[3:]
    m = m[-.691 + db(m) > -70]
    if not len(m):
        return -99
    m = m[db(m) > db(m.mean()) - 10]
    return -.691 + db(m.mean())


def bands(x, n=2048):
    """Energy in third-octave bands over time: [band, time], times 512 / SR apart."""
    f, _, z = signal.stft(x, SR, nperseg=n, noverlap=n - 512, padded=False, axis=0)
    p = (np.abs(z) ** 2).sum(1)
    edges = 100 * 2 ** (np.arange(0, 23) / 3)
    return np.array([p[(f >= a) & (f < b)].sum(0) for a, b in zip(edges, edges[1:])])


def heard(w, rest):
    """Share of a sound that stands out: of its loudest band-moments, how many are not covered by the rest (2 dB under it or better)."""
    W, R = bands(w), bands(rest)
    # a band spreads into its neighbours in the ear, mostly upward
    R = np.maximum.reduce([R, np.vstack([np.zeros((1, R.shape[1])), R[:-1] * 10 ** -.9]), np.vstack([R[1:] * 10 ** -1.8, np.zeros((1, R.shape[1]))])])
    strong = W > W.max() * 10 ** -2.5
    return float((W > R * 10 ** -.2)[strong].mean()) if strong.any() else 0.0


def main(d, only):
    for name in ['explore', 'rain', 'boss', 'travel', 'menus', 'loot', 'snow', 'water', 'desert', 'crystal', 'heron', 'snuffer', 'elites']:
        if not os.path.exists(f'{d}/{name}.f32') or only and name not in only:
            continue
        x = np.fromfile(f'{d}/{name}.f32', 'f4').reshape(-1, 12)
        log = json.load(open(f'{d}/{name}.json'))
        S = {g: x[:, 2 * i:2 * i + 2] for i, g in enumerate(GROUPS)}
        P = {g: power(s) for g, s in S.items()}
        print(f'\n== {name}, {len(x) / SR:.0f} s\n{"":10} overall  loudest moment   peak')
        for g in GROUPS:
            if P[g].max() > 1e-9:
                print(f'{g:10} {overall(P[g]):6.1f}  {-.691 + db(over(P[g], 4).max()):8.1f}   {20 * np.log10(np.abs(S[g]).max() + 1e-9):13.1f}')
        dry = sum(S[g] for g in GROUPS[1:5])
        n = len(x) // HOP
        held = db((dry[:n * HOP] ** 2).reshape(n, -1).mean(1)) - db((S['mix'][:n * HOP] ** 2).reshape(n, -1).mean(1))
        on = held[10:] > 1
        print(f'limiter: holds back more than 1 dB for {100 * on.mean():.1f}% of the time, at most {held[10:].max():.1f} dB')

        m, s = -.691 + db(over(P['mix'], 4)), -.691 + db(over(P['mix'], 30))
        jump = m[34:] - np.maximum(s[30:-4], -45)
        k = np.argsort(jump)[::-1]
        tops = []
        for i in k:
            if all(abs(i - j) > 20 for j in tops):
                tops.append(i)
            if len(tops) == 4:
                break
        near = lambda t: ', '.join(sorted({l['name'] for l in log if l['played'] and t - .6 < l['t'] < t + .1})) or 'music or ambience'
        print('jumps above the 3 s before:', '; '.join(f'{(i + 34) / 10:.1f} s +{jump[i]:.0f} ({near((i + 34) / 10)})' for i in tops))

        made = [l for l in log if l['played']]
        count = {}
        for l in made:
            count[l['name']] = count.get(l['name'], 0) + 1
        starts = np.array([l['t'] for l in made])
        crowd = max((((starts >= t) & (starts < t + .1)).sum() for t in starts), default=0)
        print(f'sounds: {len(made)} played, {len(log) - len(made)} dropped, at most {crowd} begin within a tenth of a second')
        print('        ' + ', '.join(f'{k} {v}' for k, v in sorted(count.items(), key=lambda e: -e[1])[:12]))

        print(f'{"energy":10}' + ''.join(f'{b:>7}' for b in BANDS[:-1]) + '  Hz and up, dB')
        for g in GROUPS[:4]:
            f, p = signal.welch(S[g].mean(1), SR, nperseg=8192)
            print(f'{g:10}' + ''.join(f'{db(p[(f >= a) & (f < b)].sum() * f[1]):7.0f}' for a, b in zip(BANDS, BANDS[1:])))

        small, rows = {g: signal.sosfilt(LAPTOP, S[g], axis=0) for g in ['mix', 'watched', 'music', 'ambience', 'effects', 'interface']}, {}
        rest, rest_small = [sum(q[g] for g in ['music', 'ambience', 'effects', 'interface']) - q['watched'] for q in (S, small)]
        for l in log:
            if l['watched'] and l['played']:
                a = int(l['t'] * SR)
                b = a + int(.7 * SR)
                if b < len(x):
                    r = lambda q: -.691 + db(power(q[a:b]).mean())
                    rows.setdefault(l['name'], []).append((heard(S['watched'][a:b], rest[a:b]), heard(small['watched'][a:b], rest_small[a:b]), r(S['watched']) - r(rest), r(small['watched']) - r(rest_small)))
        if rows:
            print('watched sounds      n   stands out: headphones / laptop (worst)     against the rest, dB')
            for k, v in sorted(rows.items()):
                q = np.array(v, float)
                print(f'  {k:20} {len(v):2}   {100 * q[:, 0].mean():10.0f}% / {100 * q[:, 1].mean():.0f}% ({100 * q[:, 1].min():.0f}%){q[:, 2].mean():24.1f} / {q[:, 3].mean():.1f}')
        l, r = S['mix'].T
        print(f'laptop speakers: {overall(power(small["mix"])) - overall(P["mix"]):+.1f} dB overall. Headphones: left minus right {db((l ** 2).mean()) - db((r ** 2).mean()):+.1f} dB, both sides alike {np.corrcoef(l, r)[0, 1]:.2f}')


main(sys.argv[1], sys.argv[2:])
