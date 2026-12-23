"""Honey and Glass: the theme of Glasswood. D with a raised fourth (G sharp), five beats to the bar.

The glass is the raised fourth, soft bells and an uneven five that never quite lets you count. The honey is a cello, low and near,
singing the call A D E. Deep in the cave the light almost goes out; when the tune returns, violins carry it up the old tree.

  intro 4 | cello 16 | the grotto, flute 8 | clarinet and piano 16 | the gulf 8 | everyone 16 | coda 8
"""
from engine import Curve, Stage
from notation import arpeggio, chord, pad, tune
from parts import BALANCE as LEVELS, DESK, Form, bed, ring_in_bar, roots, touch

V = {k: chord(v) for k, v in {
    'D': 'D3 A3 D4 E4 F#4', 'E/D': 'D3 G#3 B3 E4 G#4', 'Bm7': 'B2 F#3 A3 D4 F#4', 'Gmaj7': 'G2 D3 B3 D4 F#4', 'A7sus': 'A2 E3 G3 D4 E4', 'A': 'A2 E3 A3 C#4 E4', 'F#m7': 'F#2 C#3 A3 C#4 E4', 'Em7': 'E2 B2 G3 D4 E4',
    'Gm6': 'G2 D3 Bb3 D4 E4', 'A/G': 'G2 E3 A3 C#4 E4', 'Ebmaj7': 'Eb3 Bb3 D4 G4 Bb4', 'F': 'F2 C3 A3 C4 G4', 'Gm7': 'G2 D3 Bb3 D4 F4'}.items()}
HELD = {k: chord(v) for k, v in {
    'D': 'D F# A', 'E/D': 'D G# B', 'Bm7': 'B D F#', 'Gmaj7': 'D B D', 'A7sus': 'A D E', 'A': 'A C# E', 'F#m7': 'F# A C#', 'Em7': 'E G B', 'Gm6': 'G Bb D', 'A/G': 'G C# E A', 'Ebmaj7': 'G Bb G', 'F': 'F A C',
    'Gm7': 'G Bb D'}.items()}
VERSE = 'D E/D D E/D Bm7 Gmaj7 A7sus A D E/D F#m7 Bm7 Em7 Gm6 A7sus D'.split()
GROTTO = 'Gmaj7 A/G F#m7 Bm7 Em7 F#m7 Gmaj7 A7sus'.split()
GULF = 'Bm7 Gmaj7 Bm7 Gmaj7 Ebmaj7 F Gm7 A7sus'.split()
INTRO, CODA = 'D E/D D E/D'.split(), 'D E/D D E/D Gmaj7 Gm6 D D'.split()

SONG = '''A3:2 D4:1 E4:2 | G#4:3 F#4:1 E4:1 | F#4:3 D4:2 | E4:3 B3:2 | D4:2 F#4:1 A4:2 | G4:3 F#4:1 D4:1 | E4:3 D4:2 | C#4:4 r:1
      | A3:2 D4:1 E4:2 | G#4:3 B4:2 | A4:3 E4:2 | F#4:3 D4:2 | G4:2 F#4:1 E4:2 | Bb3:2 D4:1 E4:2 | D4:3 E4:2 | D4:4 r:1'''
HUM = '''F#5:2 C#5:1 D5:2 | C#5:3 E5:2 | A4:3 C#5:2 | D5:4 r:1 | G5:2 D5:1 E5:2 | C#5:3 E5:2 | F#5:2 B4:1 D5:2 | E5:4 r:1'''
BAR, CLASH = 5, 1.5
F = Form(BAR, (('intro', 4), ('a1', 16), ('grotto', 8), ('a2', 16), ('gulf', 8), ('a3', 16), ('coda', 8)))
at, END = F.at, F.end
RESUME = [F(k, 9) for k in ('a1', 'a2', 'a3')]


def clock():
    return F.clock([('a1', 1, 86, .92), ('a1', 5, 87, .96), ('a1', 9, 88, .92), ('a1', 13, 87, .95), ('grotto', 1, 92, .88), ('grotto', 5, 93, .96), ('a2', 1, 88, .86), ('a2', 9, 90, .93), ('gulf', 1, 78, .82), ('gulf', 5, 84, .94),
                    ('a3', 1, 88, .8), ('a3', 5, 90, .96), ('a3', 9, 91, .92), ('a3', 13, 88, .95), ('coda', 1, 80, .84), ('coda', 5, 76, .9)], 78, 54)


def compose():
    s = Stage(clock(), END, tail=7, seed=67)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    # ---- three and two, ten small steps
    uneven = (1, .68, .76, .7, .8, .7, .94, .7, .78, .66)
    glint = [[0, 1, 2, 3, 4, 3, 1, 2, 4, 3], [0, 2, 1, 3, 4, 2, 1, 3, 4, 2]]
    drip = lambda names, start, vel: arpeggio([V[c] for c in names], start, glint, bar=BAR, step=.5, vel=vel, accent=uneven)
    hp = drip(INTRO, 0, .34) + drip(VERSE, at['a1'], .36) + drip(VERSE, at['a2'], .38) + drip(VERSE, at['a3'], .44) + drip(CODA[:6], at['coda'], .32)
    hp = ring_in_bar(hp, BAR) + [(F('gulf', i + 1) + .1 * k, 4.8, n, .34) for i, c in enumerate(GULF) for k, n in enumerate(V[c])] + [(F('coda', 7) + .16 * k, 9.5, n, .32) for k, n in enumerate(chord('D3 A3 D4 E4 F#4 A4'))]
    s.pluck('harp', 'harp', hp, loose=.007)
    s.pluck('marimba', 'marimba', [(F('grotto', i + 1) + o, 1.3, V[c][j] + (12 if V[c][j] < 50 else 0), v) for i, c in enumerate(GROTTO) for o, j, v in ((0, 0, .44), (1, 2, .3), (2, 3, .34), (3, 1, .4), (4, 3, .3))]
            + [(F('a2', i + 1) + o, 1.3, V[c][j] + (12 if V[c][j] < 50 else 0), v) for i, c in enumerate(VERSE) if i >= 8 for o, j, v in ((0, 0, .36), (3, 1, .3))], loose=.008)
    bells = [(F('intro', n) + o, p) for n, o, p in ((1, 2, 81), (1, 3, 86), (2, 1, 80), (2, 3, 83), (3, 2, 78), (3, 3, 81), (4, 1, 83), (4, 3, 80))]
    bells += [(F('a1', i + 1) + o, V[c][j] + 24) for i, c in enumerate(VERSE) if i % 4 in (1, 3) for o, j in ((3, 2), (4, 1))]
    bells += [(F('gulf', i + 1) + o, V[c][j] + 12 + (12 if V[c][j] < 62 else 0)) for i, c in enumerate(GULF) for o, j in ((1, 3), (2.5, 2), (4, 4))]
    bells += [(F('coda', n) + o, p) for n, o, p in ((2, 1, 83), (2, 3, 80), (4, 1, 83), (4, 3, 80), (6, 3, 82), (8, 1, 81), (8, 2, 86))]
    s.soundfont('celesta', 8, [(b, 2.5, n, .26) for b, n in bells], loose=.010)

    # ---- the honey
    s.line('cello', 'cellos', tune(SONG, at['a1'], bar=BAR) + tune('''F#3:5 | B3:5 | A3:5 | G#3:3 E3:2 | F#3:5 | B3:5 | G3:5 | E3:4 r:1 | F#3:5 | B3:3 E4:2 | C#4:5 | B3:5 | B3:5 | G3:5 | G3:3 A3:2 | F#3:4 r:1''', at['a2'], bar=BAR)
           + tune(SONG, at['a3'], bar=BAR) + tune('r:5 | r:5 | A3:2 D4:1 E4:2 | E4:5 | B3:5 | Bb3:5 | A3:5 | ~:4 r:1', at['coda'], bar=BAR),
           Curve([(at['a1'], .58), (F('a1', 2.3), .74), (F('a1', 4.6), .56), (F('a1', 5.7), .78), (F('a1', 8.5), .54), (F('a1', 10.5), .88), (F('a1', 13), .74), (F('a1', 16.6), .42), (at['a2'], .4), (F('a2', 11), .56), (F('a2', 16.6), .3),
                  (at['a3'], .6), (F('a3', 10.5), .84), (F('a3', 16.6), .42), (F('coda', 3), .46), (F('coda', 8.6), .1)]), early=.09)
    s.line('flute', 'flute', tune(HUM, at['grotto'], bar=BAR) + tune('''r:5 | B4:3 E5:2 | r:5 | r:3 G#5:1 B5:1 | F#5:5 | D5:5 | r:5 | r:2 E5:1 A5:1 r:1 | F#5:5 | E5:3 G#5:2 | A5:5 | F#5:5 | E5:5 | D5:3 Bb5:2 | A5:5 | F#5:4 r:1''', at['a3'], bar=BAR),
           Curve([(at['grotto'], .56), (F('grotto', 2.4), .68), (F('grotto', 4.6), .5), (F('grotto', 5.6), .76), (F('grotto', 8.6), .46), (at['a3'], .44), (F('a3', 11), .62), (F('a3', 16.6), .32)]), early=.02)
    s.line('clarinet', 'clarinet', tune(SONG, at['a2'], shift=12, bar=BAR), Curve([(at['a2'], .5), (F('a2', 2.3), .64), (F('a2', 4.6), .48), (F('a2', 5.7), .7), (F('a2', 8.5), .46), (F('a2', 10.5), .8), (F('a2', 13), .66), (F('a2', 16.6), .38)]), early=.02)
    s.line('violins', 'violins', tune('Bb4:5 | C5:5 | D5:5 | E5:4 r:1', F('gulf', 5), bar=BAR) + tune(SONG, at['a3'], shift=12, bar=BAR),
           Curve([(F('gulf', 5), .24), (F('gulf', 8), .62), (F('gulf', 8.7), .5), (at['a3'], .66), (F('a3', 2.3), .8), (F('a3', 4.6), .64), (F('a3', 5.7), .88), (F('a3', 8.5), .66), (F('a3', 10.5), .98), (F('a3', 13), .82), (F('a3', 16.6), .4)]), early=.12)
    s.line('horn', 'horn', tune('F#3:5 | G#3:5 | A3:5 | B3:5 | D4:5 | D4:5 | D4:3 E4:2 | C#4:4 r:1 | D4:5 | E4:5 | C#4:5 | D4:5 | B3:5 | D4:5 | D4:3 E4:2 | D4:4 r:1', at['a3'], bar=BAR), Curve([(at['a3'], .4), (F('a3', 10.5), .66), (F('a3', 16.6), .3)]), early=.04)

    rh = [(F('a2', n) + o, d, p, .28) for n, o, d, p in ((1, 3, 2, 78), (3, 3, 2, 81), (4, 3, 2, 80), (8, 1, 4, 76), (8, 2, 3, 81), (9, 3, 2, 78), (12, 3, 2, 81), (16, 1, 4, 78), (16, 2, 3, 81))]
    rh += touch(tune('r:5 | r:5 | r:5 | r:5 | F#5:2 C#5:1 D5:2 | E5:5 | A4:2 D5:1 E5:2 | F#5:4 r:1', at['coda'], bar=BAR), .32, BAR, (0, 3))
    s.pluck('piano', 'piano', rh, ring=lifts)
    s.pluck('piano low', 'piano', [(F('a3', i + 1) + o, 5 - o, V[c][j], v) for i, c in enumerate(VERSE) for o, j, v in ((0, 0, .38), (.04, 1, .28), (3, 2, .22))]
            + [(F('grotto', i + 1), 5, V[c][0], .28) for i, c in enumerate(GROTTO)], ring=lifts)

    bed(s, HELD, INTRO + VERSE + GROTTO + VERSE, 0, Curve([(0, .1), (F('intro', 3), .28), (at['a1'], .22), (F('a1', 5.7), .34), (F('a1', 8.5), .26), (F('a1', 10.6), .44), (F('a1', 16), .28), (at['grotto'], .3), (F('grotto', 6), .42), (at['a2'], .34),
        (F('a2', 10.6), .54), (F('a2', 16.6), .3)]), BAR)
    bed(s, HELD, GULF + VERSE + CODA, at['gulf'], Curve([(at['gulf'], .16), (F('gulf', 5), .26), (F('gulf', 8.6), .54), (at['a3'], .52), (F('a3', 5.7), .64), (F('a3', 8.5), .54), (F('a3', 10.6), .78), (F('a3', 16), .42), (at['coda'], .28), (F('coda', 6), .32), (END - .5, .03)]), BAR)
    roots(s, V, GROTTO + VERSE, at['grotto'], Curve([(at['grotto'], .26), (at['a2'], .34), (F('a2', 11), .5), (F('a2', 16.7), .26)]), BAR)
    roots(s, V, GULF[4:] + VERSE + CODA[:6], F('gulf', 5), Curve([(F('gulf', 5), .2), (F('gulf', 8.6), .5), (at['a3'], .52), (F('a3', 10.6), .72), (F('a3', 16), .38), (F('coda', 6.8), .06)]), BAR)
    veil = lambda names, start: [n for l in pad([(HELD[c], 1) for c in names], start, [(62, 69), (69, 77)], bar=BAR) for n in l]
    s.glow('glow', veil(INTRO, 0) + veil(GULF, at['gulf']) + veil(CODA, at['coda']), Curve([(0, .55), (F('intro', 3), .8), (at['a1'], .4), (at['gulf'], .7), (F('gulf', 5), .95), (at['a3'], .4), (at['coda'], .6), (END - .5, .2)]))
    return s.perform()


BALANCE = {**LEVELS, 'cello': -23.5, 'horn': -29.5, 'glow': -36}
RIDE = [('intro', 3.5), ('a1', 1.5), ('grotto', .5), ('a2', 1), ('gulf', 2.5), ('a3', -.5), ('coda', 3)]
