"""A Light in the Window: Hearthwick, once its lamp is lit. D major, an easy four.

The road's call, A D E, finally walks in at the door and gets its answer. It is a kitchen tune: guitar, clarinet and piano, one voice
joining after another, the way people come to a table. While the lamp is dark there is no music at all, so this is what the light brings.

  intro 4 | clarinet 8 | piano joins 8 | cello 8 | violins 8 | oboe and horn 8 | piano alone 8 | everyone 8 | coda 6
"""
from engine import Curve, Stage
from notation import chord, tune
from parts import BALANCE as LEVELS, DESK, Form, bed, ring_in_bar, roots, touch

V = {k: chord(v) for k, v in {
    'D': 'D3 A3 D4 F#4 A4', 'D9': 'D3 A3 D4 E4 F#4', 'G': 'G2 D3 B3 D4 G4', 'D/F#': 'F#2 D3 A3 D4 F#4', 'A': 'A2 E3 A3 C#4 E4', 'Bm7': 'B2 F#3 A3 D4 F#4', 'Em7': 'E2 B2 G3 D4 E4', 'A7sus': 'A2 E3 G3 D4 E4',
    'A7/C#': 'C#3 E3 A3 E4 G4', 'Gm6': 'G2 D3 Bb3 D4 E4', 'D/A': 'A2 F#3 A3 D4 F#4', 'B7': 'B2 F#3 A3 D#4 F#4'}.items()}
HELD = {k: chord(v) for k, v in {
    'D': 'D F# A', 'D9': 'D F# A', 'G': 'G B D', 'D/F#': 'F# A D', 'A': 'A C# E', 'Bm7': 'B D F#', 'Em7': 'E G B', 'A7sus': 'A D E', 'A7/C#': 'C# E A', 'Gm6': 'G Bb D', 'D/A': 'A D F#', 'B7': 'B D# F#'}.items()}
HOME = 'D G D/F# A D Bm7 Em7 D'.split()
TABLE = 'G D/F# Em7 A7/C# G Gm6 D/A A7sus'.split()
INTRO, CODA = 'D9 G D9 A7sus'.split(), 'D9 G D9 Gm6 D D'.split()

SONG = '''A4:1 D5:1 E5:1.5 F#5:.5 | D5:1 B4:1 B4:2 | A4:1.5 B4:.5 D5:2 | E5:3 r:1 | A4:1 D5:1 E5:1.5 F#5:.5 | A5:1 F#5:1 D5:2 | E5:1 G5:1 F#5:.5 E5:1.5 | D5:3 r:1'''
VOICE = '''B4:1 D5:1 G5:1.5 F#5:.5 | F#5:1 D5:1 A4:2 | G4:1 B4:1 E5:1.5 D5:.5 | C#5:3 r:1 | B4:1 D5:1 G5:1 A5:1 | Bb5:1.5 A5:.5 G5:2 | F#5:1.5 E5:.5 D5:2 | E5:1 D5:1 E5:1 r:1'''
BAR, CLASH = 4, 1.5
F = Form(BAR, (('intro', 4), ('a1', 8), ('a2', 8), ('b1', 8), ('a3', 8), ('b2', 8), ('alone', 8), ('a4', 8), ('coda', 6)))
at, END = F.at, F.end
RESUME = []


def clock():
    return F.clock([('a1', 1, 86, .94), ('a1', 5, 87, .97), ('a2', 1, 88, .94), ('b1', 1, 88, .93), ('b1', 5, 89, .97), ('a3', 1, 90, .92), ('a3', 5, 91, .97), ('b2', 1, 90, .92), ('b2', 5, 91, .97), ('alone', 1, 78, .84), ('alone', 5, 78, .94),
                    ('a4', 1, 90, .8), ('a4', 5, 90, .96), ('coda', 1, 82, .88)], 80, 52)


def compose():
    s = Stage(clock(), END, tail=5.5, seed=83)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    ease = (1, .64, .78, .66, .92, .64, .8, .68)
    ways = ([0, 2, 3, 2, 1, 3, 4, 3], [0, 2, 4, 3, 1, 2, 3, 2])
    pick = lambda names, start, vel: [(start + i * BAR + .5 * k, 4 - .5 * k + .25, V[c][j], vel * ease[k]) for i, c in enumerate(names) for k, j in enumerate(ways[i % 2])]
    g = pick(INTRO, 0, .52) + pick(HOME, at['a1'], .52) + pick(HOME, at['a2'], .54) + pick(TABLE, at['b1'], .54) + pick(HOME, at['a3'], .58) + pick(TABLE, at['b2'], .56) + pick(HOME, at['a4'], .62) + pick(CODA[:4], at['coda'], .48)
    g += [(F('coda', 5) + .12 * k, 7, n, .42) for k, n in enumerate(V['D'])]
    s.soundfont('guitar', 24, g, loose=.010)

    s.line('clarinet', 'clarinet', tune(SONG, at['a1'], bar=BAR) + tune('F#4:4 | G4:4 | F#4:4 | E4:3 r:1 | F#4:4 | F#4:4 | G4:2 A4:2 | F#4:3 r:1', at['a2'], bar=BAR)
           + tune('r:4 | r:4 | r:4 | r:1 E5:1 A5:1 r:1 | r:4 | r:4 | r:4 | r:1 A4:1 C#5:1 r:1', at['b1'], bar=BAR) + tune('F#4:4 | G4:4 | D4:2 F#4:2 | A4:3 r:1 | F#4:4 | D4:4 | B3:2 E4:2 | F#4:3 r:1', at['a4'], bar=BAR),
           Curve([(at['a1'], .54), (F('a1', 3.6), .62), (F('a1', 6.3), .74), (F('a1', 8.6), .46), (at['a2'], .38), (F('a2', 8.6), .34), (at['b1'], .48), (F('b1', 8.8), .4), (at['a4'], .42), (F('a4', 7), .52), (F('a4', 8.6), .28)]), early=.02)
    s.line('cello', 'cellos', tune(VOICE, at['b1'], shift=-12, bar=BAR) + tune('D3:4 | G3:4 | A3:4 | A3:2 C#4:1 r:1 | F#3:2 A3:2 | B3:2 D4:2 | B3:2 G3:2 | A3:3 r:1', at['a3'], bar=BAR)
           + tune('D4:2 B3:2 | A3:4 | B3:4 | A3:3 r:1 | B3:2 D4:2 | D4:2 Bb3:2 | A3:4 | A3:3 r:1', at['b2'], bar=BAR) + tune('F#3:4 | B3:4 | A3:2 D4:2 | E4:2 C#4:1 r:1 | A3:4 | D4:4 | G3:2 B3:2 | A3:3 r:1', at['a4'], bar=BAR),
           Curve([(at['b1'], .6), (F('b1', 1.7), .7), (F('b1', 4.5), .56), (F('b1', 6.3), .84), (F('b1', 8.7), .5), (at['a3'], .44), (F('a3', 6), .58), (at['b2'], .46), (F('b2', 6), .6), (F('b2', 8.7), .4), (at['a4'], .54), (F('a4', 6), .7), (F('a4', 8.6), .3)]), early=.09)
    s.line('violins', 'violins', tune(SONG, at['a3'], bar=BAR) + tune(SONG, at['a4'], bar=BAR),
           Curve([(at['a3'], .56), (F('a3', 3.6), .66), (F('a3', 6.3), .8), (F('a3', 8.6), .46), (at['a4'], .7), (F('a4', 3.6), .78), (F('a4', 6.3), .94), (F('a4', 8.6), .44)]), early=.10)
    s.line('oboe', 'oboe', tune(VOICE, at['b2'], bar=BAR), Curve([(at['b2'], .52), (F('b2', 1.7), .62), (F('b2', 4.5), .5), (F('b2', 6.3), .76), (F('b2', 8.7), .44)]), early=.02)
    s.line('horn', 'horn', tune('G3:4 | F#3:2 A3:2 | B3:4 | E4:3 r:1 | D4:4 | D4:4 | D4:4 | D4:2 C#4:1 r:1', at['b2'], bar=BAR) + tune('F#3:4 | G3:4 | A3:4 | E4:3 r:1 | D4:4 | F#4:4 | E4:4 | D4:3 r:1', at['a4'], bar=BAR),
           Curve([(at['b2'], .44), (F('b2', 6), .62), (F('b2', 8.6), .4), (at['a4'], .5), (F('a4', 6.3), .7), (F('a4', 8.6), .32)]), early=.04)
    s.line('flute', 'flute', tune('A5:4 | G5:2 D5:2 | F#5:4 | A5:3 r:1 | F#5:2 A5:2 | D6:4 | B5:2 A5:2 | A5:3 r:1', at['a4'], bar=BAR) + tune('r:4 | r:4 | A4:1 D5:1 E5:2 | D5:4 | A4:4', at['coda'], bar=BAR),
           Curve([(at['a4'], .4), (F('a4', 6.3), .58), (F('a4', 8.6), .34), (F('coda', 3), .48), (F('coda', 5.8), .14)]), early=.02)

    rh = touch(tune(SONG, at['a2'], bar=BAR), .44, BAR, (0, 2)) + touch(tune(SONG, at['alone'], bar=BAR), .40, BAR, (0, 2)) + touch(tune('A4:1 D5:1 E5:2 | D5:4 | r:4 | r:4', at['coda'], bar=BAR), .32, BAR)
    # someone at the table adds a second voice
    rh += [(F('alone', n) + o, d, p, .24) for n, o, d, p in ((1, 1, 1, 66), (1, 2, 2, 69), (2, 2, 2, 67), (3, 2, 2, 66), (4, 0, 3, 69), (5, 1, 1, 66), (5, 2, 2, 69), (6, 0, 2, 66), (6, 2, 2, 66), (7, 0, 2, 67), (8, 0, 3, 66))]
    rh += [(F('a1', n) + o, d, p, .24) for n, o, d, p in ((4, 2, 2, 81), (4, 3, 1, 85), (8, 1, 3, 78), (8, 2, 2, 81))]
    s.pluck('piano', 'piano', rh, ring=lifts)
    lh = [(F(k, i + 1) + o, 4 - o, V[c][j], v * x) for k, v in (('a2', .30), ('alone', .32), ('a4', .38)) for i, c in enumerate(HOME) for o, j, x in ((0, 0, 1), (1, 1, .7), (2, 2, .78), (3, 3, .68))]
    s.pluck('piano low', 'piano', ring_in_bar(lh, BAR), ring=lifts)
    tread = lambda names, start, v: [(start + i * BAR + o, .9, V[c][j], v * x) for i, c in enumerate(names) for o, j, x in ((0, 0, 1), (2, 1, .75))]
    s.pluck('pizzicato', 'pizzicato', tread(HOME, at['a2'], .42) + tread(TABLE, at['b1'], .42) + tread(HOME, at['a3'], .46) + tread(TABLE, at['b2'], .44) + tread(HOME, at['a4'], .5), loose=.008)
    s.pluck('harp', 'harp', [(F(k, n) - .15 + .05 * i, 3.4, p, .34) for k in ('a4', 'coda') for n in (1, 3) for i, p in enumerate(chord('D3 A3 D4 F#4 A4 D5'))])

    bed(s, HELD, INTRO + HOME + HOME + TABLE + HOME + TABLE, 0, Curve([(0, .08), (at['a1'], .22), (at['a2'], .28), (at['b1'], .36), (F('b1', 6), .5), (at['a3'], .42), (F('a3', 6), .56), (at['b2'], .4), (F('b2', 6), .54), (F('b2', 8.8), .28)]), BAR)
    bed(s, HELD, HOME + HOME + CODA, at['alone'], Curve([(at['alone'], .08), (F('alone', 6), .2), (F('alone', 8.8), .4), (at['a4'], .54), (F('a4', 6.3), .72), (F('a4', 8.8), .38), (at['coda'], .28), (END - .5, .03)]), BAR)
    roots(s, V, TABLE + HOME + TABLE, at['b1'], Curve([(at['b1'], .34), (at['a3'], .44), (F('b2', 6), .5), (F('b2', 8.8), .26)]), BAR)
    roots(s, V, HOME + CODA[:4], at['a4'], Curve([(at['a4'], .54), (F('a4', 6), .64), (F('a4', 8.8), .34), (F('coda', 4.8), .06)]), BAR)
    return s.perform()


BALANCE = {**LEVELS, 'guitar': -28.5}
RIDE = [('intro', 3), ('a1', 1.5), ('a2', .5), ('b1', .5), ('a3', 0), ('b2', 0), ('alone', 3), ('a4', -.5), ('coda', 3)]
