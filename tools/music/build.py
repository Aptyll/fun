"""Renders the score to public/music. Usage: python3 build.py [piece ...] [--wav DIR] [--stems DIR]

Fight music is cut into cues (an opening, loops, an ending) that the game puts together as the fight goes. The cue times,
and the beats of the exploration pieces, are written to src/audio/score.json so the game can change music in time.
"""
import argparse
import importlib
import json
import os
import subprocess
import tempfile

import numpy as np
import soundfile as sf

from engine import SR, highpass, levels, master, mix

PIECES = ['amber_road', 'above_the_mist', 'first_light', 'moon_in_the_water', 'sails_over_sand', 'honey_and_glass', 'a_light_in_the_window']
FIGHTS = ['sparks_on_the_road', 'the_gatewarden', 'one_flame', 'the_great_snuffer', 'the_lamp_is_lit']  # and two staged scenes, each one long cue
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/music')
SCORE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/audio/score.json')
LEAD = .15  # seconds kept before each cue's first beat, for early bows and breaths


def step_ride(piece):
    ends = list(piece.at.values())[1:] + [piece.END]
    return [(t, v) for (k, v), e in zip(piece.RIDE, ends) for t in (piece.at[k] + 1, e - 1)]


def save_stems(stems, name, stage, parts):
    os.makedirs(stems, exist_ok=True)
    np.savez(f'{stems}/{name}.npz', notes=np.array(stage.notes, dtype=object), **{f's_{k}': v for k, v in parts.items()}, t=stage.clock.t, b=stage.clock.b)


def encode(y, name, wav=None):
    with tempfile.TemporaryDirectory() as td:
        path = f'{wav or td}/{name}.wav'
        os.makedirs(os.path.dirname(path), exist_ok=True)
        sf.write(path, y, SR, subtype='PCM_24')
        os.makedirs(OUT, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-c:a', 'libmp3lame', '-b:a', '160k', f'{OUT}/{name}.mp3'], check=True)
    print(f'{name}: {len(y) / SR:.1f} s, {os.path.getsize(f"{OUT}/{name}.mp3") / 1e6:.1f} MB')


def note_score(name, entry):
    score = json.load(open(SCORE)) if os.path.exists(SCORE) else {}
    score[name] = entry
    with open(SCORE, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(score.items())) + '\n}\n')


def note_beats(name):
    """Where the beats of an exploration piece fall, and the places it can pick up again after a fight."""
    piece = importlib.import_module(name)
    clock = piece.clock()
    note_score(name, {'beats': [round(float(clock(b)), 2) for b in range(piece.END)], 'resume': [round(float(clock(b)), 3) for b in sorted([*piece.at.values(), *piece.RESUME])]})


def render_fight(name, stems=None, wav=None):
    """One file per layer, all with the same cue times, so the game can start layers together and fade between them."""
    piece = importlib.import_module(name)
    stage, clock = piece.compose(), piece.clock()
    ride = step_ride(piece)
    layers, parts = {}, {}
    for suffix, takes in piece.LAYERS.items():
        x, p = mix(stage, piece.DESK, piece.BALANCE, ride, only=[k for k in stage.stems if takes(k)])
        layers[suffix] = highpass(x, 28)
        parts.update(p)
    for a, b in getattr(piece, 'HUSH', []):  # a silence with nothing in it, not even the hall
        t = np.arange(stage.n) / SR
        quiet = np.interp(t, [clock(a) - .8, clock(a), clock(b) - .15, clock(b) - .1], [1, 0, 0, 1])[:, None]
        layers = {k: x * quiet for k, x in layers.items()}
    lead, cues = int(LEAD * SR), sorted(piece.CUES.items(), key=lambda c: c[1][0])
    out, entry = {k: [] for k in layers}, {}
    at = {k: 0 for k in layers}
    whole = np.zeros((stage.n, 2))
    for i, (cue, (a, b)) in enumerate(cues):
        first, last = int(clock(a) * SR), int(round(clock(a) * SR) + round((clock(b) - clock(a)) * SR))
        stop = int(clock(cues[i + 1][1][0]) * SR) - lead if i + 1 < len(cues) else stage.n
        loops = cue in piece.LOOPS
        cut = {}
        for k, x in layers.items():
            if loops:  # what rings past the end is folded onto the beginning, so the repeat is seamless
                body, tail = x[first:last].copy(), x[last:stop]
                body[:len(tail)] += tail[:len(body)]
                if first:
                    pre = x[max(0, first - lead):first]
                    body[-len(pre):] += pre
                cut[k] = np.concatenate([body[-3 * SR:], body, body[:3 * SR]])
            else:
                y = x[max(0, first - lead):stop].copy()
                y = np.concatenate([np.zeros((lead - min(first, lead), 2)), y])
                r = int(.6 * SR)
                y[-r:] *= np.linspace(1, 0, r)[:, None] ** 1.5
                cut[k] = y
        gain = levels(sum(cut.values()), piece.LUFS[cue])[:, None]
        entry[cue] = {'length': round((last - first) / SR, 6)}
        if loops:
            entry[cue]['exits'] = [round(float(clock(q) - clock(a)), 4) for q in np.arange(a, b, piece.LOOPS[cue])]
        for k in layers:
            y = cut[k] * gain
            if loops:  # drop the borrowed edges, then keep a short margin for the encoder
                n = last - first
                body = y[3 * SR:3 * SR + n]
                whole[first:last] += body
                y = np.concatenate([body[-lead:], body, body[:lead]])
            else:
                f = max(0, first - lead)
                whole[f:f + len(y) - max(0, lead - first)] += y[max(0, lead - first):]
            if np.abs(y).max() < 5e-3:  # this layer is silent here, but for the last breath of the hall
                continue
            entry[cue]['at' + k] = round(at[k] / SR + LEAD, 6)
            out[k].append(np.concatenate([y, np.zeros((SR // 4, 2))]))
            at[k] += len(out[k][-1])
    if stems:
        save_stems(stems, name, stage, parts)
    for k in layers:
        encode(np.concatenate(out[k]).astype('f4'), name + k, wav)
    if wav:
        sf.write(f'{wav}/{name}_whole.wav', whole.astype('f4'), SR, subtype='PCM_24')
    note_score(name, entry)


def render(name, stems=None, wav=None):
    if name in FIGHTS:
        return render_fight(name, stems, wav)
    piece = importlib.import_module(name)
    stage = piece.compose()
    x, parts = mix(stage, piece.DESK, piece.BALANCE, step_ride(piece))
    y = master(x)
    fade = int(3 * SR)
    y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    if stems:
        save_stems(stems, name, stage, parts)
    encode(y, name, wav)
    note_beats(name)


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('pieces', nargs='*', default=PIECES + FIGHTS)
    a.add_argument('--wav')
    a.add_argument('--stems')
    o = a.parse_args()
    for p in o.pieces:
        render(p, o.stems, o.wav)
