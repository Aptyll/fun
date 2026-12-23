"""Above the Mist: the quiet companion. B minor, slow four.

Its tune is the opening of Amber Road turned upside down: a falling fourth and a falling step where that one rose.
Near the end the first theme passes by, slowly, in its own key, and the piece settles there.

  intro 4 | piano 12 | cello 8 | clarinet 12 | Amber Road remembered 8 | coda 6
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import arpeggio, chord, pad, tune

V = {k: chord(v) for k, v in {
    'Bm9': 'B1 F#2 D3 A3 C#4', 'Bm11': 'B1 F#2 D3 A3 E4', 'Gmaj9': 'G1 D2 B2 F#3 A3', 'D/F#': 'F#1 D2 A2 D3 F#3', 'Em9': 'E2 B2 G3 D4 F#4', 'Em7': 'E2 B2 G3 B3 D4',
    'Gmaj7': 'G1 D2 B2 D3 F#3', 'A': 'A1 E2 C#3 E3 A3', 'F#m7': 'F#1 C#2 A2 E3 A3', 'E9': 'E2 B2 G#3 B3 D4', 'A7sus': 'A1 E2 D3 E3 G3', 'Gadd9': 'G1 D2 A2 B2 D3',
    'Dmaj7': 'D2 A2 F#3 A3 C#4', 'F#sus': 'F#1 C#2 F#2 E3 F#3', 'Bm7': 'B1 F#2 D3 F#3 A3', 'D9': 'D2 A2 E3 F#3 A3', 'A/C#': 'C#2 A2 E3 A3 C#4', 'Gm6': 'G1 D2 Bb2 E3 Bb3'}.items()}
HELD = {k: chord(v) for k, v in {
    'Bm9': 'B D F#', 'Bm11': 'B D F#', 'Gmaj9': 'D B D', 'Gadd9': 'D B D', 'Gmaj7': 'D B D', 'D/F#': 'F# A D', 'Em9': 'E G B', 'Em7': 'E G B D', 'A': 'A C# E', 'F#m7': 'F# A C# E',
    'E9': 'E G# B D', 'A7sus': 'A D E', 'Dmaj7': 'D F# A', 'F#sus': 'F# C# F#', 'Bm7': 'B D F#', 'D9': 'D F# A', 'A/C#': 'C# E A', 'Gm6': 'G Bb D E'}.items()}

# The glow keeps to open intervals, so it never leans on the melody.
GLOW = {**HELD, **{k: chord('B F# B') for k in ('Bm9', 'Bm11', 'Bm7')}}

TUNE = 'Bm7 Bm11 Gmaj9 D/F# Em9 Gmaj7 A F#m7 Bm7 E9 Gmaj7 A7sus'.split()
CELLO = 'Gadd9 A F#m7 Bm7 Em7 A Dmaj7 F#sus'.split()
MEMORY = 'D9 A/C# Bm7 Gmaj9 D/F# Em7 Gm6 D9'.split()
INTRO, CODA = 'Bm9 Gmaj9 Bm9 Gmaj9'.split(), 'Bm9 Gmaj9 Bm9 Gmaj9 D9 D9'.split()

M = '''F#5:2 C#5:1 D5:1 | B4:4 | F#5:2 D5:1 E5:1 | A4:4 | G5:2 F#5:1 E5:1 | D5:3 B4:1 | C#5:2 E5:2 | C#5:4
     | F#5:2 C#5:1 D5:1 | B4:2 G#4:2 | B4:2 D5:1 F#5:1 | E5:3 r:1'''
M_CLAR = '''F#5:2 C#5:1 D5:1 | B4:3 C#5:.5 D5:.5 | F#5:2 D5:1 E5:1 | A4:4 | G5:2 F#5:1 E5:1 | D5:2.5 C#5:.5 B4:1 | C#5:2 E5:2 | C#5:3 r:1
     | F#5:2 C#5:1 D5:1 | B4:2 G#4:2 | B4:2 D5:1 F#5:1 | E5:3 r:1'''

BAR = 4
at, _b = {}, 0
for name, n in (('intro', 4), ('a1', 12), ('b1', 8), ('a2', 12), ('memory', 8), ('coda', 6)):
    at[name] = _b
    _b += n * BAR
END = _b
RESUME = [at[k] + 8 * BAR for k in ('a1', 'a2')]  # besides section starts, phrases that can be picked up after a fight


def bars(section, n):
    return at[section] + (n - 1) * BAR


def clock():
    p = [(0, 54), (8, 58)]
    for s, n, bpm, ease in (('a1', 1, 58, .9), ('a1', 5, 59, .94), ('a1', 9, 59, .9), ('b1', 1, 61, .86), ('b1', 5, 63, .94), ('a2', 1, 60, .84),
                            ('a2', 5, 61, .94), ('a2', 9, 61, .9), ('memory', 1, 60, .8), ('memory', 5, 61, .93), ('coda', 1, 56, .82), ('coda', 3, 55, .92)):
        e = bars(s, n)
        p += [(e - 2.5, bpm), (e - .3, bpm * ease), (e + 1.5, bpm)]
    return Clock(sorted(p + [(bars('coda', 5), 50), (END, 42)]), END)


def compose():
    s = Stage(clock(), END, tail=6.5, seed=23)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    flow = [[0, 1, 2, 3, 4, None, 3, None], [0, 1, 2, 4, 3, None, 2, None]]
    accent = (1, .74, .8, .86, .92, .7, .8, .7)

    def sing(notes, vel):
        top = max(n[2] for n in notes)
        return [(b, d, n, vel * (1 - .012 * (top - n)) * (1.0 if b % 4 == 0 else .93)) for b, d, n in notes]

    rh = sing(tune('r:4 | r:2 F#5:1 C#5:1 | B4:4 | r:4', 0, bar=4), .34) + sing(tune(M, at['a1'], bar=4), .46)
    # a third below, only where the tune rests, like a second voice agreeing
    rh += [(bars('a1', n) + o, 2, p, .26) for n, o, p in ((2, 2, 78), (4, 2, 74), (8, 1, 76), (8, 2, 81))]
    # answers between the clarinet's phrases
    rh += sing(tune('r:4 | r:2 F#5:1 A5:1 | r:4 | r:2 D5:1 F#5:1 | r:4 | r:4 | r:4 | r:1 E5:1 A5:1 C#6:1 | r:4 | r:4 | r:4 | r:2 A5:1 D6:1', at['a2'], bar=4), .32)
    rh += sing(tune('F#5:2 C#5:2 | B4:4 | F#5:2 A5:2 | D5:4 | A4:2 D5:2 | E5:4', at['coda'], bar=4), .34)
    rh += [(bars('coda', 6) + 2, 6, 78, .24), (bars('coda', 6) + 3, 6, 81, .2)]
    s.pluck('piano', 'piano', rh, ring=lifts)
    lh = arpeggio([V[c] for c in TUNE], at['a1'], flow, bar=4, vel=.36, accent=accent)
    lh += arpeggio([V[c] for c in CELLO], at['b1'], flow, bar=4, vel=.34, accent=accent)
    lh += arpeggio([V[c] for c in TUNE], at['a2'], flow, bar=4, vel=.36, accent=accent)
    lh += [(bars('memory', i + 1) + .06 * k, 4, n, .34) for i, c in enumerate(MEMORY) for k, n in enumerate(V[c][:3])]
    lh += arpeggio([V[c] for c in CODA[:5]], at['coda'], [0, 1, 2, 3, None, 4, None, None], bar=4, vel=.30, accent=accent)
    lh += [(bars('coda', 6) + .12 * k, 8, n, .30) for k, n in enumerate(V['D9'])]
    s.pluck('piano low', 'piano', lh, ring=lifts)

    s.line('cello', 'cellos', tune('''D4:2 B3:1 D4:1 | E4:3 C#4:1 | A3:2 C#4:1 E4:1 | D4:4 | B3:1.5 C#4:.5 D4:1 G4:1 | F#4:2 E4:2 | C#4:2 A3:2 | B3:2 A#3:2''', at['b1'], bar=4)
           + tune('F#3:4 | F#3:3 A3:1 | B3:4 | F#3:4 | G3:4 | B3:4 | A3:2 C#4:2 | A3:4 | B3:4 | G#3:4 | B3:4 | A3:4', at['a2'], bar=4)
           + tune('F#3:4 | E3:4 | D3:4 | D3:2 B3:2 | A3:4 | B3:4 | Bb3:4 | A3:4', at['memory'], bar=4),
           Curve([(at['b1'], .56), (bars('b1', 2), .66), (bars('b1', 4), .58), (bars('b1', 5.5), .78), (bars('b1', 8), .55), (at['a2'], .34), (bars('a2', 6), .46), (bars('a2', 12), .36),
                  (at['memory'], .4), (bars('memory', 6), .55), (at['coda'] - .5, .25)]), early=.09)

    s.line('clarinet', 'clarinet', tune(M_CLAR, at['a2'], bar=4), Curve([(at['a2'], .58), (bars('a2', 5), .74), (bars('a2', 8), .56), (bars('a2', 9), .66), (bars('a2', 11.5), .74), (at['memory'], .5)]), early=.02)

    s.line('violins', 'violins', tune('A4:3 D5:1 | E5:3 F#5:1 | F#5:2 E5:1 D5:1 | B4:4 | A4:3 D5:1 | G5:3 F#5:1 | E5:2 D5:2 | D5:4', at['memory'], bar=4),
           Curve([(at['memory'], .44), (bars('memory', 2.7), .62), (bars('memory', 4.5), .5), (bars('memory', 6.2), .74), (bars('memory', 8), .5), (at['coda'], .3)]), early=.12)

    ranges = [(47, 57), (55, 65), (62, 69)]
    def bed(names, start, dyn):
        for i, l in enumerate(pad([(HELD[n], 1) for n in names], start, ranges, bar=4)):
            s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, dyn, early=.14, shape=.10)
    bed(INTRO + TUNE, 0, Curve([(0, .12), (8, .34), (at['a1'], .28), (bars('a1', 6), .42), (bars('a1', 8), .32), (bars('a1', 11), .46), (at['b1'], .36)]))
    bed(CELLO + TUNE + MEMORY + CODA, at['b1'], Curve([
        (at['b1'], .36), (bars('b1', 6), .5), (at['a2'], .38), (bars('a2', 6), .52), (bars('a2', 8), .42), (bars('a2', 12), .5), (at['memory'], .42), (bars('memory', 6), .6),
        (at['coda'], .36), (bars('coda', 5), .28), (END - .5, .04)]))

    roots = [(start + 4 * i, 4, V[c][0] if V[c][0] >= 28 else V[c][0] + 12) for start, names in ((at['b1'], CELLO), (at['a2'], TUNE), (at['memory'], MEMORY)) for i, c in enumerate(names)]
    s.line('bass', 'basses', roots, Curve([(at['b1'], .34), (bars('b1', 6), .48), (at['a2'], .34), (bars('a2', 11), .48), (bars('memory', 6), .54), (at['coda'] - .5, .2)]), early=.1, shape=.08)

    # the portal, far off
    s.glow('glow', [n for l in pad([(GLOW[c], 1) for c in INTRO + TUNE + CELLO + TUNE + MEMORY + CODA], 0, [(69, 76), (74, 82)], bar=4) for n in l],
           Curve([(0, .5), (6, .8), (at['a1'], .5), (at['b1'], .42), (at['a2'], .5), (at['memory'], .8), (at['coda'], .75), (END - .5, .3)]))
    twinkle = [(2, 86), (3, 81), (5, 83)]
    twinkle += [(10, 86), (11, 81), (13, 83)]
    twinkle += [(bars('memory', i + 1) + o, V[c][j] + 24 + (12 if V[c][j] < 57 else 0)) for i, c in enumerate(MEMORY) for o, j in ((1, 3), (2, 4), (3, 2))]
    twinkle += [(bars('coda', 2) + 1, 90), (bars('coda', 2) + 2, 86), (bars('coda', 4) + 1, 86), (bars('coda', 4) + 2, 90), (bars('coda', 6) + 4, 93)]
    s.soundfont('celesta', 8, [(b, 2.5, n, .3) for b, n in twinkle], loose=.012)

    hp = []
    for i, c in enumerate(CELLO):
        t = sorted({x + o for x in V[c][2:] for o in (0, 12)})
        hp += [(bars('b1', i + 1) + .5 * k + .5, min(2, 3.6 - .5 * k), n, .34 - .012 * abs(k - 3)) for k, n in enumerate((t + t[-2:0:-1])[:7])]
    for i, c in enumerate(MEMORY):
        t = sorted({x + o for x in V[c] for o in (12, 24) if x + o > 45})[:6]
        hp += [(bars('memory', i + 1) - .22 + .045 * k, 3.6, n, .40) for k, n in enumerate(t)]
    s.pluck('harp', 'harp', hp)
    return s.perform()


strings = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)
DESK = {
    'piano': dict(pan=.04, width=.8, send=-10, eq=lambda x: shelf(bell(highpass(x, 60), 300, -1.5, .8), 4000, 1.5, 'high')),
    'piano low': dict(pan=.04, width=.85, send=-12, eq=lambda x: bell(highpass(x, 38), 180, -2, .8)),
    'clarinet': dict(pan=.18, send=-8, eq=lambda x: bell(highpass(x, 180), 1500, -1.5, .9)),
    'violins': dict(pan=-.16, width=.9, send=-7, eq=strings),
    'pad0': dict(pan=.20, width=.9, send=-8, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)),
    'pad1': dict(pan=-.10, width=1.1, send=-8, eq=strings),
    'pad2': dict(pan=-.28, width=1.1, send=-8, eq=strings),
    'cello': dict(pan=.22, width=.8, send=-9, eq=lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6500, 2)),
    'bass': dict(pan=.1, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1200)),
    'harp': dict(pan=.36, width=.6, send=-8, eq=lambda x: highpass(x, 90)),
    'glow': dict(width=1.2, send=-7, eq=lambda x: lowpass(highpass(x, 200), 6000)),
    'celesta': dict(pan=-.38, width=.7, send=-6, eq=lambda x: highpass(x, 300)),
}
BALANCE = {'piano': -24, 'piano low': -29.5, 'clarinet': -24.5, 'violins': -23.5, 'pad0': -34, 'pad1': -34, 'pad2': -34, 'cello': -27, 'bass': -33,
           'harp': -31, 'glow': -38, 'celesta': -36}
RIDE = [('intro', 4), ('a1', 1), ('b1', 0), ('a2', 0), ('memory', 0), ('coda', 3)]
