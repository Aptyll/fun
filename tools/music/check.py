"""Listens by measurement. Reads stems written by build.py --stems and reports what an ear would notice first:
loudness arc, balance of the parts, clashing notes, tuning, tone and clicks. Usage: check.py STEMS_DIR WAV_DIR piece"""
import importlib
import os
import sys

import numpy as np
import soundfile as sf
from scipy import signal

from engine import SR

N = 'C C# D Eb E F F# G Ab A Bb B'.split()
name = lambda p: f'{N[int(p) % 12]}{int(p) // 12 - 1}'


def main(stems, wavs, piece):
    m = importlib.import_module(piece)
    z = np.load(f'{stems}/{piece}.npz', allow_pickle=True)
    whole = f'{wavs}/{piece}_whole.wav'  # fight music: every layer of every cue, in score order
    x, _ = sf.read(whole if os.path.exists(whole) else f'{wavs}/{piece}.wav', dtype='float32')
    sec = lambda b: np.interp(b, z['b'], z['t'])
    marks = [(k, sec(b)) for k, b in m.at.items()] + [('end', len(x) / SR)]
    rms = lambda y: 10 * np.log10((y ** 2).mean() + 1e-12)

    print('LOUDNESS by section (dB): mix, then each part')
    parts = [k[2:] for k in z.files if k.startswith('s_')]
    S = {k: z['s_' + k] for k in parts}
    print(f"{'':8}{'start':>6}{'mix':>7} " + ''.join(f'{k[:7]:>8}' for k in parts))
    for (k, a), (_, b) in zip(marks, marks[1:]):
        i, j = int(a * SR), int(b * SR)
        print(f'{k:8}{a:6.0f}{rms(x[i:j]):7.1f} ' + ''.join((lambda r: f'{r:8.1f}' if r > -75 else f"{'.':>8}")(rms(v[i:j])) for v in S.values()))

    print(f'\nCLASHES: a semitone or minor ninth between two parts for {getattr(m, "CLASH", 1)} beats or more')
    notes = [(n[0], float(n[1]), float(n[2]), int(n[3])) for n in z['notes']]
    seen = set()
    for i, a in enumerate(notes):
        for b in notes[i + 1:]:
            t0, t1 = max(a[1], b[1]), min(a[1] + a[2], b[1] + b[2])
            d = abs(a[3] - b[3])
            if t1 - t0 >= getattr(m, 'CLASH', 1) - 1e-6 and (d in (1, 13)) and 'celesta' not in (a[0], b[0]):
                sct = [k for k, v in m.at.items() if v <= t0 + 1e-6][-1]
                bar = getattr(m, 'BAR', 3)
                key = (sct, int((t0 - m.at[sct]) // bar) + 1, *sorted((a[3], b[3])))
                if key not in seen:
                    seen.add(key)
                    print(f'  {sct} bar {key[1]}: {a[0]} {name(a[3])} / {b[0]} {name(b[3])}  {t1 - t0:.1f} beats')

    print('\nTUNING: strongest partials against equal temperament')
    for k, y in [('mix', x), *S.items()]:
        n, dev, w = 1 << 16, [], []
        for i in range(0, len(y) - n, n):
            s = np.abs(np.fft.rfft(y[i:i + n].mean(1) * np.hanning(n)))
            if s.max() < 1:
                continue
            pk, _ = signal.find_peaks(s, height=s.max() * .08)
            f = pk * SR / n
            ok = (f > 180) & (f < 1300)
            q = 69 + 12 * np.log2(f[ok] / 440)
            dev += list((q - np.round(q)) * 100)
            w += list(s[pk[ok]])
        dev, w = np.array(dev), np.array(w) + 1e-9
        if len(dev):
            print(f'  {k:10} mean {np.average(dev, weights=w):+5.1f} cents, spread {np.sqrt(np.average(dev ** 2, weights=w)):5.1f}, beyond 20 cents {100 * w[np.abs(dev) > 20].sum() / w.sum():4.1f}%')

    print('\nTONE by section: share of energy per band (dB relative to 250-500)')
    ed = [30, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
    print(f"{'':8}" + ''.join(f'{e:>8}' for e in ed[:-1]))
    for (k, a), (_, b) in zip(marks, marks[1:]):
        f, p = signal.welch(x[int(a * SR):int(b * SR)].mean(1), SR, nperseg=8192)
        e = np.array([10 * np.log10(p[(f >= lo) & (f < hi)].sum() + 1e-15) for lo, hi in zip(ed, ed[1:])])
        print(f'{k:8}' + ''.join(f'{v:8.1f}' for v in e - e[3]))

    # sharpness: how much of what the ear hears (A-weighted) lies above 3 kHz, in short windows, because one bare bell can hide in a long average
    f, t, p = signal.stft(x.mean(1), SR, nperseg=4096)
    aw = (12194 ** 2 * f ** 4 / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2))) ** 2
    e = np.abs(p) ** 2 * aw[:, None]
    n = max(1, int(3 / (t[1] - t[0])))
    whole_, top = e.sum(0), e[f > 3000].sum(0)
    a, b = (np.convolve(v, np.ones(n), 'valid') for v in (whole_, top))
    loud = a > a.max() * 1e-3
    share = np.where(loud, b / np.maximum(a, 1e-20), 0)
    print(f'\nSHARPNESS: {100 * top.sum() / whole_.sum():.1f}% above 3 kHz, sharpest 3 s {100 * share.max():.1f}% at {t[int(share.argmax())]:.0f} s (keep under 16%)')

    hp = signal.sosfilt(signal.butter(4, 9000, 'high', fs=SR, output='sos'), x.mean(1))
    e = np.abs(hp)
    med = signal.medfilt(e[:len(e) // 64 * 64].reshape(-1, 64).max(1), 101) + 1e-5
    k = e[:len(e) // 64 * 64].reshape(-1, 64).max(1) / med
    hits = np.flatnonzero((k > 14) & (e[:len(e) // 64 * 64].reshape(-1, 64).max(1) > 2e-3))
    for h in hits[:3]:
        i = int(h * 64)
        print('  spike in', max(S, key=lambda k: np.abs(np.diff(S[k][i:i + 64], 3, axis=0)).max()))
    print(f'\nCLICKS: {len(hits)} suspicious spikes', [round(float(h * 64 / SR), 2) for h in hits[:12]])
    print(f'PEAK {20 * np.log10(np.abs(x).max()):.1f} dBFS, stereo correlation {np.corrcoef(x[:, 0], x[:, 1])[0, 1]:.2f}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
