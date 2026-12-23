"""Amber Road: the exploration theme. D major, slow waltz.

The whole piece grows from three notes, A D E: a step up out of rest. The bridge lifts the same shape through
B flat and C, so that when the theme returns in D it arrives rather than repeats.

  intro 8 | theme, piano 16 | theme, flute 16 | second theme, violins 16 | link 6 | bridge 16 | theme, all 16
  | second theme, piano alone 8 | coda 12
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import arpeggio, chord, pad, tune

V = {k: chord(v) for k, v in {
    'D9': 'D3 A3 D4 E4 F#4', 'A/C#': 'C#3 A3 C#4 E4 A4', 'Bm7': 'B2 F#3 A3 D4 F#4', 'Gmaj7': 'G2 D3 B3 D4 F#4',
    'D/F#': 'F#2 A3 D4 E4 F#4', 'Em9': 'E2 B2 G3 D4 F#4', 'A7sus': 'A2 E3 G3 D4 E4', 'A': 'A2 E3 A3 C#4 E4',
    'F#m/C#': 'C#3 A3 C#4 E4 F#4', 'Gmaj9': 'G2 D3 A3 B3 F#4', 'G/D': 'D3 G3 B3 D4 G4', 'Gm6': 'G2 D3 Bb3 D4 E4',
    'D/A': 'A2 F#3 A3 D4 F#4', 'A/G': 'G2 E3 A3 C#4 E4', 'F#m7': 'F#2 C#3 A3 C#4 E4', 'B7sus': 'B2 F#3 A3 E4 F#4',
    'B7': 'B2 F#3 A3 D#4 F#4', 'Bb9': 'Bb2 F3 Bb3 C4 D4', 'Bb2': 'Bb2 F3 C4 D4 F4', 'Em7': 'E2 B2 G3 D4 E4', 'C69': 'C3 G3 A3 D4 E4',
    'C': 'C3 G3 C4 D4 E4', 'Gm7': 'G2 D3 Bb3 D4 F4', 'Am7': 'A2 E3 G3 C4 E4', 'A7': 'A2 E3 G3 C#4 E4',
    'Gm/D': 'D3 G3 Bb3 D4 E4'}.items()}

THEME = 'D9 A/C# Bm7 Gmaj7 D/F# Em7 A7sus A D9 F#m/C# Bm7 Gmaj9 Em7 A7sus D9 G/D'.split()
SECOND = 'Gmaj7 A/G F#m7 Bm7 Em7 Gm6 D/A A Gmaj9 A/G F#m7 B7sus Em7 A7sus D9 G/D'.split()
BRIDGE = 'Bb9 Bb2 C69 C Gm7 Gm7 Am7 Am7 Bb9 Bb2 C69 C A7sus A7sus A7 A7'.split()
INTRO = 'D9 D9 Gmaj9 Gmaj9 D9 Bm7 Gmaj9 A7sus'.split()
LINK = 'D9 D9 Gmaj9 Gmaj9 Em7 A7sus'.split()
CODA = 'D9 Gm/D D9 Gm/D Bb9 C69 D9 G/D Gm/D D9 D9 D9'.split()

M1 = '''A4:2 D5:1 | E5:2 F#5:1 | F#5:1.5 E5:.5 D5:1 | B4:3 | A4:2 D5:1 | G5:2 F#5:1 | E5:2 D5:1 | C#5:3
      | A4:2 D5:1 | E5:2 F#5:1 | A5:2 F#5:1 | D5:2 B4:1 | F#5:1 E5:1 D5:1 | E5:2 A4:1 | D5:3 | ~:2 r:1'''
M1_FLUTE = '''A4:2 D5:1 | E5:2 F#5:.5 G5:.5 | F#5:1.5 E5:.5 D5:1 | B4:2 C#5:.5 D5:.5 | A4:2 D5:1 | G5:2 F#5:1 | E5:1.5 F#5:.5 D5:1 | C#5:2 r:1
      | A4:2 D5:1 | E5:2 F#5:.5 G5:.5 | A5:2 F#5:1 | D5:2 B4:1 | F#5:1 E5:1 D5:1 | E5:2 A4:1 | D5:3 | ~:2 r:1'''
M2 = '''D5:1.5 E5:.5 F#5:1 | E5:2 C#5:1 | C#5:1.5 D5:.5 E5:1 | D5:3 | B4:1.5 C#5:.5 D5:1 | D5:2 Bb4:1 | A4:2 F#5:1 | E5:3
      | D5:1.5 E5:.5 F#5:1 | A5:2 E5:1 | F#5:2 C#5:1 | E5:1.5 F#5:.5 D#5:1 | E5:2 G5:1 | E5:1.5 D5:.5 E5:1 | F#5:3 | ~:2 r:1'''

# What the strings hold: plain chord tones, leaving the colour notes to the guitar, harp and melody.
HELD = {k: chord(x) for k, x in {
    'D9': 'D F# A', 'A/C#': 'C# E A', 'Bm7': 'B D F# A', 'Gmaj7': 'D B D', 'Gmaj9': 'D B D', 'D/F#': 'F# A D', 'Em7': 'E G B D', 'Em9': 'E G B D',
    'A7sus': 'A D E', 'A': 'A C# E', 'F#m/C#': 'C# A F# E', 'G/D': 'D G B', 'Gm6': 'G Bb D E', 'D/A': 'A F# D', 'A/G': 'G C# E A', 'F#m7': 'F# A C# E',
    'B7sus': 'B E F#', 'B7': 'B D# F# A', 'Bb9': 'Bb D F C', 'Bb2': 'Bb D F C', 'C69': 'C E G D', 'C': 'C E G D', 'Gm7': 'G Bb D F', 'Am7': 'A C E G',
    'A7': 'A C# G E', 'Gm/D': 'D Bb G'}.items()}

GLOW = {**HELD, 'Gm7': chord('G D G'), 'A7': chord('A E A')}  # open intervals where the tune leans close

BAR = 3
at = {}
_b = 0
for name, bars in (('intro', 8), ('a1', 16), ('a2', 16), ('b1', 16), ('link', 6), ('bridge', 16), ('a3', 16), ('b2', 8), ('coda', 12)):
    at[name] = _b
    _b += bars * BAR
END = _b
RESUME = [at[k] + 8 * BAR for k in ('a1', 'a2', 'b1', 'a3')]  # besides section starts, phrases that can be picked up after a fight


def v(names):
    return [V[n] for n in names]


def bars(section, n):
    """Beat where bar n (from 1) of a section starts."""
    return at[section] + (n - 1) * BAR


def within_bar(notes, over=0.0):
    """Lets accompaniment ring to the bar line but not into the next chord."""
    return [(b, min(max(d, .5), (int(b + .02) // BAR + 1) * BAR - b + over), n, x) for b, d, n, x in notes]


def clock():
    p = [(0, 74), (6, 82)]
    def phrase(s, n, bpm, ease=.93):  # each phrase settles a little before the next begins
        e = bars(s, n)
        p.extend([(e - 2.5, bpm), (e - .3, bpm * ease), (e + 1.5, bpm)])
    phrase('a1', 1, 82, .88); p.append((bars('a1', 2), 84))
    phrase('a1', 9, 85); phrase('a2', 1, 86, .9); phrase('a2', 9, 87); phrase('b1', 1, 87, .9)
    phrase('b1', 9, 90); phrase('link', 1, 88, .86); phrase('bridge', 1, 86, .84)
    p += [(bars('bridge', 5), 90), (bars('bridge', 13), 93), (bars('bridge', 15), 88), (bars('a3', 1) - .8, 66), (bars('a3', 1) + 1, 84)]
    phrase('a3', 9, 88); p += [(bars('a3', 15), 84), (bars('b2', 1) - .5, 62), (bars('b2', 1) + 2, 76)]
    p += [(bars('b2', 8), 72), (bars('coda', 1) - .4, 60), (bars('coda', 2), 74), (bars('coda', 7), 70), (bars('coda', 10), 60), (END, 48)]
    return Clock(sorted(p), END)


def compose():
    s = Stage(clock(), END, tail=5.5, seed=11)
    pick = [[0, 2, 3, 4, 3, 2], [0, 1, 3, 4, 2, 3]]

    # ---- guitar: the walking pulse
    g = arpeggio(v(INTRO), 0, pick, vel=.56)
    g += arpeggio(v(THEME), at['a1'], pick, vel=.56) + arpeggio(v(THEME), at['a2'], pick, vel=.60)
    g += arpeggio(v(SECOND), at['b1'], [[0, 1, 2, 3, 4, 3], [0, 2, 1, 3, 4, 2]], vel=.60)
    g += arpeggio(v(LINK), at['link'], pick, vel=.56)
    g += arpeggio(v(THEME), at['a3'], [[0, 1, 2, 3, 4, 3], [0, 2, 1, 3, 4, 2]], vel=.68)
    g += arpeggio(v(CODA[:9]), at['coda'], pick, vel=.48)
    g += [(bars('coda', 10) + .12 * i, 7, n, .42 - .01 * i) for i, n in enumerate(V['D9'])]
    # fingers leave the strings a little after each chord change
    g = [(b, d + (.4 if d <= BAR else 0), n, x) for b, d, n, x in g]
    s.soundfont('guitar', 24, g, loose=.009)

    # ---- piano
    pno, acc, lifts = [], [], [i * BAR for i in range(END // BAR + 3)]
    def sing(notes, vel, third=None):
        top = max(n[2] for n in notes)
        for b, d, n in notes:
            x = vel * (1 - .012 * (top - n)) * (1.0 if b % 3 == 0 else .93) * (1.04 if d >= 2 else .95)
            pno.append((b, d, n, x))
    for b, t in ((4, 'A4:1 D5:1 | E5:3'), (7, 'D5:1 E5:1 | F#5:3')):
        sing([(bars('intro', b) + 1 + (x[0]), x[1], x[2]) for x in tune('r:1 ' + t if False else t.replace(' | ', ' '), 0, bar=5)], .36)
    sing(tune(M1, at['a1']), .52)
    # left hand joins softly in the second half of the theme
    for i, c in enumerate(THEME[8:14]):
        pno += [(bars('a1', 9 + i) + 1, 2, V[c][2], .22), (bars('a1', 9 + i) + 1.04, 2, V[c][3], .22)]
    # answers under the flute, off the beat
    for n, t in ((4, 'D5 F#5'), (8, 'E5 A5'), (12, 'F#5 B5'), (15, 'A5 D6')):
        lo, hi = chord(t)
        pno += [(bars('a2', n) + 1, 2, lo, .28), (bars('a2', n) + 2, 1, hi, .25)]
    for i, c in enumerate(SECOND):
        n = V[c]
        acc += [(bars('b1', i + 1), 3, n[0], .36), (bars('b1', i + 1) + 1, 2, n[2], .26), (bars('b1', i + 1) + 1.03, 2, n[3], .26), (bars('b1', i + 1) + 2, 1, n[4], .24)]
    for i, c in enumerate(BRIDGE):
        n, up = V[c], .30 + .014 * i
        acc += [(bars('bridge', i + 1), 3, n[0] - (12 if n[0] > 45 else 0), up), (bars('bridge', i + 1) + .02, 3, n[0], up * .8)]
        if i >= 8:
            acc += [(bars('bridge', i + 1) + .5 * k, 1, n[j] + 12, up * .8) for k, j in enumerate((1, 2, 3, 4, 3, 2))]
    for i, c in enumerate(THEME):
        n = V[c]
        low = n[0] - (12 if n[0] > 45 else 0)
        acc += [(bars('a3', i + 1), 3, low, .46), (bars('a3', i + 1) + .02, 3, low + 12, .36)]
        acc += [(bars('a3', i + 1) + .5 * k, 1.5, n[j] + o, .34) for k, (j, o) in enumerate(((1, 0), (2, 0), (3, 0), (1, 12), (2, 12), (3, 0))) if k]
    # alone: the second theme over a slow left hand
    sing(tune(M2.split('|')[0] + '|' + '|'.join(M2.split('|')[1:8]), at['b2']), .40)
    for i, c in enumerate(SECOND[:8]):
        n = V[c]
        acc += [(bars('b2', i + 1), 3, n[0], .30)] + [(bars('b2', i + 1) + .5 + .5 * k, 2, n[j], .22 + .01 * k) for k, j in enumerate((1, 2, 3))]
    sing(tune('A4:2 D5:1 | E5:3 | A4:2 D5:1 | E5:2 G5:1 | F5:2 D5:1 | E5:2 G5:1 | F#5:3 | ~:3', at['coda']), .36)
    pno += [(bars('coda', 10) + 1, 5, 74, .24), (bars('coda', 10) + 2, 5, 76, .22), (bars('coda', 11), 6, 81, .22), (bars('coda', 11) + 1.6, 6, 86, .18)]
    s.pluck('piano', 'piano', pno, ring=lifts)
    s.pluck('piano low', 'piano', within_bar(acc), ring=lifts)

    # ---- flute
    s.line('flute', 'flute', tune(M1_FLUTE, at['a2']), Curve([(at['a2'], .62), (bars('a2', 6), .72), (bars('a2', 8), .6), (bars('a2', 11), .8), (bars('a2', 16), .5)]), early=.02)
    s.line('flute', 'flute', tune('r:3 | A4:1 D5:1 E5:1 | F#5:3 | ~:1 r:2 | r:3 | r:3', at['link']), Curve([(at['link'], .5), (bars('link', 3), .6), (bars('link', 4), .4)]), early=.02)
    s.line('flute', 'flute', tune('F5:2 Bb5:1 | C6:3 | G5:2 C6:1 | D6:3 | D6:2 B5:1 | A5:2 r:1', bars('bridge', 9)), Curve([(bars('bridge', 9), .5), (bars('bridge', 13), .7), (bars('bridge', 15), .6)]), early=.02)

    # ---- strings
    high = at['bridge']
    lead = tune(M2, at['b1']) + tune('D5:2 F5:1 | A5:2 G5:1 | E5:2 C5:1 | E5:3 | F5:2 Bb5:1 | C6:3 | G5:2 C6:1 | D6:3 | D6:2 B5:1 | A5:3 | G5:1 F#5:1 E5:1 | A5:2 r:1', bars('bridge', 5))
    lead += tune(M1, at['a3'])
    s.line('violins', 'violins', lead, Curve([
        (at['b1'], .52), (bars('b1', 3), .6), (bars('b1', 6), .66), (bars('b1', 8), .55), (bars('b1', 10), .76), (bars('b1', 13), .72), (bars('b1', 16), .45),
        (bars('bridge', 5), .42), (bars('bridge', 9), .6), (bars('bridge', 12), .8), (bars('bridge', 14), .86), (bars('bridge', 16), .7),
        (at['a3'], .8), (bars('a3', 6), .88), (bars('a3', 8), .74), (bars('a3', 11), .95), (bars('a3', 14), .72), (bars('a3', 16), .42)]), early=.10)
    descant = tune('''A5:2 D6:1 | E6:3 | D6:3 | B5:3 | A5:2 D6:1 | D6:3 | B5:3 | A5:3 | A5:2 D6:1 | C#6:3 | D6:3 | B5:3 | B5:3 | D6:3 | A5:3 | ~:2 r:1''', at['a3'])
    s.line('descant', 'violins', descant, Curve([(at['a3'], .5), (bars('a3', 2), .62), (bars('a3', 8), .52), (bars('a3', 11), .72), (bars('a3', 16), .3)]), early=.10)

    low = [(50, 58), (55, 66), (62, 70)]
    def bed(names, start, dyn, ranges=low, tag='pad'):
        for i, l in enumerate(pad([(HELD[n], 1) for n in names], start, ranges)):
            s.line(f'{tag}{i}', 'cellos' if i < 1 else 'violins', l, dyn, early=.12, shape=.10)
    bed(INTRO[2:], bars('intro', 3), Curve([(bars('intro', 3), .12), (bars('intro', 7), .4), (at['a1'], .22)]))
    bed(THEME[3:], bars('a1', 4), Curve([(bars('a1', 4), .16), (bars('a1', 8), .36), (bars('a1', 9), .32), (bars('a1', 11), .46), (bars('a1', 16), .34)]))
    bed(THEME, at['a2'], Curve([(at['a2'], .36), (bars('a2', 6), .5), (bars('a2', 9), .42), (bars('a2', 11), .58), (bars('a2', 16), .42)]))
    bed(SECOND, at['b1'], Curve([(at['b1'], .42), (bars('b1', 6), .54), (bars('b1', 8), .46), (bars('b1', 10), .64), (bars('b1', 16), .40)]))
    bed(LINK, at['link'], Curve([(at['link'], .34), (bars('link', 4), .36), (bars('link', 6), .22)]))
    bed(BRIDGE, high, Curve([(high, .26), (bars('bridge', 5), .4), (bars('bridge', 12), .66), (bars('bridge', 14), .74), (bars('bridge', 16), .6)]))
    bed(THEME, at['a3'], Curve([(at['a3'], .62), (bars('a3', 6), .7), (bars('a3', 8), .58), (bars('a3', 11), .76), (bars('a3', 16), .36)]))
    bed(CODA, at['coda'], Curve([(at['coda'], .16), (bars('coda', 3), .34), (bars('coda', 6), .46), (bars('coda', 9), .34), (bars('coda', 11), .22), (END - .5, .02)]))

    # cello: a second voice that moves when the melody rests
    c = tune('''F#3:3 | E3:3 | D3:3 | B2:2 D3:1 | F#3:3 | E3:2 D3:1 | E3:3 | A3:2 G3:1 | F#3:3 | C#4:2 A3:1 | B3:2 A3:1 | G3:2 F#3:1 | G3:3 | E3:2 G3:1 | F#3:3 | G3:2 A3:1''', at['a2'])
    c += tune('''B3:3 | A3:2 G3:1 | A3:3 | F#3:1 A3:1 D4:1 | G3:2 B3:1 | Bb3:2 G3:1 | F#3:2 A3:1 | A3:2 C#4:1 | B3:3 | C#4:2 A3:1 | A3:3 | ~:3 | B3:3 | D4:3 | A3:3 | ~:2 r:1''', at['b1'])
    c += tune('F4:3 | ~:2 D4:1 | E4:3 | ~:2 C4:1 | D4:3 | ~:2 F4:1 | E4:3 | ~:2 G4:1 | E4:3 | D4:3 | C#4:3 | E4:2 r:1', bars('bridge', 5), shift=-12)
    c += tune('r:3 | r:3 | r:3 | B3:1 D4:1 F#4:1 | E4:3 | D4:2 Bb3:1 | A3:3 | C#4:3', at['b2'])
    c += tune('F#3:3 | E3:3 | F#3:3 | G3:3 | F3:3 | G3:3 | A3:3 | B3:3 | Bb3:3 | A3:3 | ~:3 | ~:2 r:1', at['coda'])
    s.line('cello', 'cellos', c, Curve([
        (at['a2'], .42), (bars('a2', 10), .62), (bars('a2', 16), .5), (at['b1'], .52), (bars('b1', 4), .64), (bars('b1', 10), .7), (bars('b1', 16), .4),
        (bars('bridge', 5), .4), (bars('bridge', 14), .74), (bars('bridge', 16), .6), (at['b2'], .5), (bars('b2', 6), .62), (bars('b2', 8), .5),
        (at['coda'], .34), (bars('coda', 6), .5), (bars('coda', 9), .42), (END - .5, .08)]), early=.09)

    def roots(names, start, dyn, oct=0):
        n = []
        for i, k in enumerate(names):
            r = V[k][0] - 12
            r += 12 if r < 28 else 0
            if n and n[-1][2] == r and n[-1][1] < 6:
                n[-1] = (n[-1][0], n[-1][1] + 3, r)
            else:
                n.append((start + 3 * i, 3, r))
        s.line('bass', 'basses', n, dyn, early=.10, shape=.08)
    roots(THEME[8:], bars('a1', 9), Curve([(bars('a1', 9), .24), (bars('a1', 16), .36)]))
    roots(THEME + SECOND, at['a2'], Curve([(at['a2'], .4), (at['b1'], .48), (bars('b1', 10), .6), (bars('b1', 16), .4)]))
    roots(BRIDGE + THEME, high, Curve([(high, .3), (bars('bridge', 9), .5), (bars('bridge', 15), .72), (at['a3'], .66), (bars('a3', 11), .74), (bars('a3', 16), .36)]))
    roots(CODA[:-1], at['coda'], Curve([(at['coda'], .22), (bars('coda', 6), .4), (END - 3, .08)]))

    # ---- horn: guide tones, the bridge call, then the answering tune
    h = tune('D4:3 | C#4:3 | A3:3 | ~:3 | G3:3 | Bb3:3 | A3:3 | ~:3 | D4:3 | C#4:3 | A3:3 | B3:3 | ~:3 | D4:3 | A3:3 | ~:2 r:1', at['b1'])
    h += tune('F4:2 Bb4:1 | C5:3 | G4:2 C5:1 | D5:3', high)
    h += tune('Bb3:3 | D4:3 | C4:3 | ~:3 | D4:3 | ~:3 | E4:3 | ~:3 | D4:3 | ~:3 | C#4:3 | ~:2 r:1', bars('bridge', 5))
    h += tune('''F#3:3 | A3:3 | D4:3 | D4:1 E4:1 F#4:1 | F#4:3 | B3:2 D4:1 | D4:3 | C#4:1 E4:1 G4:1 | F#4:3 | C#4:3 | D4:3 | B3:1 D4:1 E4:1 | B3:3 | D4:3 | A3:3 | ~:2 r:1''', at['a3'])
    s.line('horn', 'horn', h, Curve([
        (at['b1'], .32), (bars('b1', 10), .5), (bars('b1', 16), .28), (high, .56), (bars('bridge', 2), .66), (bars('bridge', 4), .66), (bars('bridge', 5), .36),
        (bars('bridge', 14), .62), (bars('bridge', 16), .5), (at['a3'], .56), (bars('a3', 4), .7), (bars('a3', 8), .72), (bars('a3', 12), .76), (bars('a3', 16), .34)]), early=.04)

    # ---- harp and celesta: light on the leaves, and the glow of the portal
    hp = []
    def ripple(c, b, vel, n=12, step=.25):
        tones = sorted({x + o for x in c[1:] for o in (0, 12, 24)})[:8]
        order = list(range(len(tones))) + list(range(len(tones) - 2, 0, -1))
        hp.extend((b + k * step, 2.2, tones[order[k % len(order)]], vel * (1.12 if k % 4 == 0 else .9) * (1 + .02 * order[k % len(order)])) for k in range(n))
    for i, c in enumerate(BRIDGE[:14]):
        ripple(V[c], bars('bridge', i + 1), .26 + .012 * i)
    for i, c in ((4, THEME[3]), (8, THEME[7]), (12, THEME[11]), (16, THEME[15])):
        t = sorted({x + o for x in V[c][1:] for o in (0, 12)})
        hp += [(bars('a2', i) + 1 + .25 * k, 2, n, .26 + .008 * k) for k, n in enumerate(t[:8])]
    hp += [(bars('link', b) + k * .5, 3, n + 12, .34) for b, c in ((1, 'D9'), (2, 'D9'), (3, 'Gmaj9'), (4, 'Gmaj9'), (5, 'Em7'), (6, 'A7sus')) for k, n in enumerate((V[c][2], V[c][4], V[c][3], V[c][4]))]
    rolls = []
    for n, c in ((1, 'D9'), (5, 'D/F#'), (9, 'D9'), (11, 'Bm7')):  # rolled chords open each phrase of the full theme
        t = [V[c][0]] + sorted({x + o for x in V[c][1:] for o in (0, 12)})
        rolls += [(bars('a3', n) - .30 + .05 * k, 2.8, x, .40 + .01 * k) for k, x in enumerate(t[:8])]
    s.pluck('harp', 'harp', within_bar(hp, .15) + rolls, loose=.005)

    s.glow('glow', [n for l in pad([(GLOW[c], 1) for c in BRIDGE], at['bridge'], [(69, 77), (74, 82)]) for n in l],
           Curve([(at['bridge'], .5), (bars('bridge', 5), .7), (bars('bridge', 12), .6), (bars('bridge', 16), .3)]))
    cel = []
    for i, c in enumerate(BRIDGE[:12]):
        t = [x + 24 for x in V[c][2:5]]
        cel += [(bars('bridge', i + 1) + o, 1.5, t[j], .34 + .01 * i) for o, j in ((.5, 0), (1.5, 2), (2.5, 1))]
    cel += [(bars('intro', b) + o, 2, n, .26) for b, o, n in ((2, 1, 81), (2, 2, 86), (6, 1, 78), (6, 2, 81))]
    cel += [(bars('coda', b) + o, 2, n, .28) for b, o, n in ((2, 1, 86), (2, 2, 88), (4, 1, 86), (4, 2, 82), (8, 1, 86), (8, 2, 91), (9, 1, 86), (9, 2, 82), (12, 0, 93))]
    s.soundfont('celesta', 8, cel)
    return s.perform()


soft_top = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)  # also keeps recording hiss down
DESK = {
    'guitar': dict(pan=-.22, width=.8, send=-15, eq=lambda x: shelf(bell(highpass(x, 75), 220, -2, .9), 3500, 2, 'high')),
    'piano': dict(pan=.05, width=.75, send=-13, eq=lambda x: shelf(bell(highpass(x, 45), 300, -1.5, .8), 4000, 1.5, 'high')),
    'piano low': dict(pan=.05, width=.8, send=-13, eq=lambda x: bell(highpass(x, 50), 200, -2, .8)),
    'flute': dict(pan=.16, send=-9, eq=lambda x: bell(highpass(x, 200), 3200, -2.5, .9)),
    'violins': dict(pan=-.18, width=.9, send=-10, eq=soft_top),
    'descant': dict(pan=.12, width=1.1, send=-7, eq=lambda x: lowpass(soft_top(x), 7000)),
    'pad0': dict(pan=.20, width=.9, send=-9, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)),
    'pad1': dict(pan=-.10, width=1.1, send=-9, eq=soft_top),
    'pad2': dict(pan=-.28, width=1.1, send=-9, eq=soft_top),
    'cello': dict(pan=.26, width=.8, send=-11, eq=lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6500, 2)),
    'bass': dict(pan=.12, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1400)),
    'horn': dict(pan=-.34, width=.7, send=-7, eq=lambda x: lowpass(highpass(x, 100), 3500)),
    'harp': dict(pan=.38, width=.6, send=-10, eq=lambda x: highpass(x, 90)),
    'glow': dict(width=1.2, send=-8, eq=lambda x: highpass(x, 200)),
    'celesta': dict(pan=-.42, width=.7, send=-8, eq=lambda x: highpass(x, 300)),
}
# Loudness each part should have while it plays, in LUFS before mastering. The melody of the moment leads.
BALANCE = {'guitar': -30, 'piano': -24.5, 'piano low': -31, 'flute': -24.5, 'violins': -21.8, 'descant': -31, 'pad0': -34, 'pad1': -33, 'pad2': -33,
           'cello': -30, 'bass': -32, 'horn': -28.5, 'harp': -31, 'celesta': -36, 'glow': -37}
# Section faders in dB, so the quiet passages stay audible over the game and the full ones never crowd it.
RIDE = [('intro', 3), ('a1', 2), ('a2', 0), ('b1', 0), ('link', 2), ('bridge', 0), ('a3', -.5), ('b2', 2.5), ('coda', 3.5)]
