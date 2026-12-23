"""Sails over Sand: the theme of Golden Reach. D, with the seventh lowered (C natural), which keeps the horizon open.

A walking guitar in three, three and two, warm wood under it, and long tunes above: the call A D E at its own pitch, on a flute.
The horn is the stranded ship, remembering the wind. In the middle there is water and shade.

  intro 8 | flute 16 | violins and oboe 16 | the ship, horn 16 | the pool, clarinet 12 | everyone 16 | coda 10
"""
from engine import Curve, Stage
from notation import chord, tune
from parts import BALANCE as LEVELS, DESK, Form, bed, ring_in_bar, roots, touch

V = {k: chord(v) for k, v in {
    'D': 'D3 A3 D4 E4 F#4', 'D/F#': 'F#2 D3 A3 D4 F#4', 'C': 'C3 G3 C4 D4 E4', 'G': 'G2 D3 B3 D4 G4', 'Asus': 'A2 E3 A3 D4 E4', 'A': 'A2 E3 A3 C#4 E4', 'Bm7': 'B2 F#3 A3 D4 F#4', 'Gmaj7': 'G2 D3 B3 D4 F#4',
    'Em7': 'E2 B2 G3 D4 E4', 'A/G': 'G2 E3 A3 C#4 E4', 'F#m7': 'F#2 C#3 A3 C#4 E4', 'Bbmaj7': 'Bb2 F3 A3 D4 F4', 'C6': 'C3 G3 A3 C4 E4', 'Gm6': 'G2 D3 Bb3 D4 E4'}.items()}
HELD = {k: chord(v) for k, v in {
    'D': 'D F# A', 'D/F#': 'F# A D', 'C': 'C E G', 'G': 'G B D', 'Asus': 'A D E', 'A': 'A C# E', 'Bm7': 'B D F#', 'Gmaj7': 'D B D', 'Em7': 'E G B', 'A/G': 'G C# E A', 'F#m7': 'F# A C#', 'Bbmaj7': 'F D F',
    'C6': 'C E G', 'Gm6': 'G Bb D'}.items()}
VERSE = 'D D C G D D/F# C Asus Bm7 Gmaj7 D/F# C Em7 G Asus D'.split()
SHIP = 'Gmaj7 A/G F#m7 Bm7 Gmaj7 A/G D/F# D Bbmaj7 C6 D D Bbmaj7 C6 Asus A'.split()
POOL = 'Gmaj7 D/F# Em7 D Gmaj7 D/F# Em7 Asus C G Gm6 D'.split()
INTRO, CODA = 'D D C G D D C G'.split(), 'D D C G Gm6 D C G D D'.split()

SONG = '''A4:1.5 D5:1.5 E5:1 | F#5:3 E5:1 | E5:1.5 D5:1.5 C5:1 | D5:4 | A4:1.5 D5:1.5 E5:1 | F#5:1.5 A5:2.5 | G5:1.5 E5:1.5 D5:1 | E5:3 r:1
      | F#5:1.5 D5:1.5 B4:1 | B4:1 D5:1 F#5:2 | A5:1.5 F#5:1.5 E5:1 | E5:1.5 G5:2.5 | B5:1.5 A5:1.5 G5:1 | G5:1 D5:1 B4:2 | A4:1.5 D5:1.5 E5:1 | D5:3 r:1'''
HORN = '''D4:2 A3:1 B3:1 | C#4:3 E4:1 | A3:2 C#4:2 | D4:4 | D4:2 A3:1 B3:1 | C#4:2 E4:2 | F#4:2 E4:1 D4:1 | A3:3 r:1
      | F4:2 D4:1 Bb3:1 | E4:3 G4:1 | F#4:4 | D4:2 E4:1 F#4:1 | F4:2 D4:1 F4:1 | G4:3 E4:1 | D4:2 E4:2 | C#4:3 r:1'''
SHADE = '''B4:1.5 D5:1.5 F#5:1 | A4:4 | G4:1.5 B4:1.5 D5:1 | F#4:4 | B4:1.5 D5:1.5 F#5:1 | E5:1.5 D5:1.5 A4:1 | B4:1.5 G4:1.5 B4:1 | A4:3 r:1
      | E5:1.5 D5:1.5 G4:1 | B4:1.5 D5:2.5 | Bb4:1.5 D5:1.5 E5:1 | D5:3 r:1'''
BAR, CLASH = 4, 1.5
F = Form(BAR, (('intro', 8), ('a1', 16), ('a2', 16), ('ship', 16), ('pool', 12), ('a3', 16), ('coda', 10)))
at, END = F.at, F.end
RESUME = [F(k, 9) for k in ('a1', 'a2', 'ship', 'a3')]


def clock():
    return F.clock([('intro', 5, 90, .97), ('a1', 1, 92, .94), ('a1', 9, 93, .95), ('a2', 1, 94, .93), ('a2', 9, 95, .95), ('ship', 1, 90, .9), ('ship', 9, 94, .94), ('pool', 1, 80, .84), ('pool', 5, 81, .95),
                    ('pool', 9, 80, .93), ('a3', 1, 95, .8), ('a3', 9, 97, .95), ('coda', 1, 90, .88), ('coda', 5, 84, .92)], 86, 56)


def compose():
    s = Stage(clock(), END, tail=6, seed=53)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    # ---- guitar: eight steps, leaning on the first, fourth and seventh
    lean = (1, .62, .7, .94, .62, .72, .88, .66)
    ways = ([0, 2, 3, 1, 3, 4, 2, 3], [0, 2, 4, 1, 3, 2, 4, 3])
    def walk(names, start, vel, skip=()):
        return [(start + i * BAR + .5 * k, 4 - .5 * k + .25, V[c][j], vel * lean[k]) for i, c in enumerate(names) for k, j in enumerate(ways[i % 2]) if k not in skip]
    g = walk(INTRO, 0, .52) + walk(VERSE, at['a1'], .54) + walk(VERSE, at['a2'], .56) + walk(SHIP, at['ship'], .50) + walk(POOL, at['pool'], .42, (1, 4)) + walk(VERSE, at['a3'], .64) + walk(CODA[:8], at['coda'], .46)
    g += [(F('coda', 9) + .13 * k, 8, n, .42) for k, n in enumerate(V['D'])]
    s.soundfont('guitar', 24, g, loose=.009)

    # ---- warm wood and soft steps
    def wood(names, start, vel):
        return [(start + i * BAR + o, 1.2, V[c][j] + (12 if V[c][j] < 45 else 0), vel * v) for i, c in enumerate(names) for o, j, v in ((0, 0, 1), (1.5, 1, .7), (3, 2, .82))]
    s.pluck('marimba', 'marimba', wood(VERSE, at['a2'], .42) + wood(SHIP[8:], F('ship', 9), .40) + wood(VERSE, at['a3'], .48) + wood(CODA[:4], at['coda'], .3)
            + [(F('pool', i + 1) + o, 1.5, V[c][j] + 12, .30) for i, c in enumerate(POOL) for o, j in ((.5, 1), (2, 3), (3.5, 2))], loose=.008)
    s.pluck('pizzicato', 'pizzicato', [(at[k] + i * BAR + o, 1, V[c][0] + (0 if o != 3 else 7 if c not in ('A/G', 'D/F#') else 0), v) for k, names in (('a1', VERSE), ('a2', VERSE), ('a3', VERSE))
            for i, c in enumerate(names) if k != 'a1' or i >= 8 for o, v in ((0, .5), (3, .34))], loose=.008)
    s.drum('drum', [(at[k] + i * BAR + o, 'thud', v) for k, first, v0 in (('a2', 0, .26), ('ship', 8, .28), ('a3', 0, .36)) for i in range(first, 16) for o, v in ((0, v0), (3, v0 * .7))])

    # ---- tunes
    s.line('flute', 'flute', tune('r:4 | r:4 | r:4 | r:4 | A4:1.5 D5:1.5 E5:1 | ~:4 | D5:4 | r:4', 0, bar=BAR) + tune(SONG, at['a1'], bar=BAR)
           + tune('F#5:4 | A5:4 | G5:4 | G5:2 D5:2 | F#5:4 | A5:2 D6:2 | C6:2 G5:2 | A5:3 r:1 | D6:3 B5:1 | F#5:2 B5:2 | D6:4 | G5:2 C6:2 | B5:2 D6:2 | B5:4 | A5:2 D5:2 | F#5:3 r:1', at['a3'], bar=BAR)
           + tune('r:4 | r:4 | r:4 | r:4 | Bb4:1.5 D5:1.5 E5:1 | F#5:4 | E5:1.5 D5:1.5 C5:1 | D5:4 | A4:4', at['coda'], bar=BAR),
           Curve([(0, .4), (F('intro', 6), .5), (at['a1'], .58), (F('a1', 2.4), .7), (F('a1', 4.6), .56), (F('a1', 6.4), .78), (F('a1', 8.6), .56), (F('a1', 11), .74), (F('a1', 13), .86), (F('a1', 16.6), .46),
                  (at['a3'], .44), (F('a3', 13), .64), (F('a3', 16.6), .36), (F('coda', 5), .5), (F('coda', 9.8), .18)]), early=.02)
    s.line('oboe', 'oboe', tune('r:4 | r:4 | r:4 | r:1.5 G4:1 B4:.5 D5:1 | r:4 | r:4 | r:4 | r:1.5 A4:1 D5:.5 E5:1 | D5:4 | B4:4 | A4:2 D5:2 | C5:4 | G4:2 B4:2 | B4:4 | E4:2 A4:2 | F#4:3 r:1', at['a2'], bar=BAR),
           Curve([(at['a2'], .5), (F('a2', 9), .42), (F('a2', 13), .56), (F('a2', 16.6), .3)]), early=.02)
    s.line('clarinet', 'clarinet', tune(SHADE, at['pool'], bar=BAR), Curve([(at['pool'], .56), (F('pool', 1.8), .68), (F('pool', 4.5), .5), (F('pool', 6), .74), (F('pool', 8.6), .5), (F('pool', 10), .72), (F('pool', 12.6), .4)]), early=.02)
    s.line('horn', 'horn', tune(HORN, at['ship'], bar=BAR) + tune('F#3:4 | A3:4 | G3:4 | B3:4 | D4:4 | D4:2 F#4:2 | E4:2 G4:2 | D4:2 E4:1 r:1 | D4:4 | F#4:4 | D4:4 | E4:4 | G4:2 E4:2 | D4:4 | D4:2 E4:2 | D4:3 r:1', at['a3'], bar=BAR),
           Curve([(at['ship'], .54), (F('ship', 2.5), .66), (F('ship', 4.8), .5), (F('ship', 7), .76), (F('ship', 8.6), .5), (F('ship', 10.4), .8), (F('ship', 14.5), .84), (F('ship', 16.6), .5), (at['a3'], .46), (F('a3', 13), .68), (F('a3', 16.6), .34)]), early=.04)
    s.line('violins', 'violins', tune(SONG, at['a2'], bar=BAR) + tune(' | '.join(HORN.replace('\n', ' ').split('|')[8:]), F('ship', 9), shift=12, bar=BAR) + tune(SONG, at['a3'], bar=BAR),
           Curve([(at['a2'], .58), (F('a2', 2.4), .7), (F('a2', 4.6), .56), (F('a2', 6.4), .78), (F('a2', 8.6), .56), (F('a2', 13), .84), (F('a2', 16.6), .46), (F('ship', 9), .5), (F('ship', 14.5), .8), (F('ship', 16.6), .46),
                  (at['a3'], .72), (F('a3', 2.4), .84), (F('a3', 4.6), .68), (F('a3', 6.4), .92), (F('a3', 8.6), .7), (F('a3', 13), .98), (F('a3', 16.6), .44)]), early=.10)
    s.line('cello', 'cellos', tune('F#3:4 | A3:4 | G3:4 | B3:4 | F#3:4 | A3:4 | G3:4 | A3:3 B3:1 | D4:4 | B3:4 | A3:4 | G3:4 | B3:4 | D4:2 B3:2 | A3:4 | A3:3 r:1', at['a2'], bar=BAR)
           + tune('D4:4 | A3:4 | B3:4 | A3:4 | D4:4 | A3:4 | G3:2 B3:2 | D4:2 E4:2 | E4:4 | D4:4 | D4:4 | A3:3 r:1', at['pool'], bar=BAR)
           + tune('F#3:2 A3:2 | D4:4 | C4:4 | B3:4 | A3:2 D4:2 | D4:4 | C4:2 E4:2 | E4:2 C#4:1 r:1 | B3:4 | D4:4 | A3:4 | C4:4 | B3:4 | D4:2 B3:2 | A3:4 | F#3:3 r:1', at['a3'], bar=BAR),
           Curve([(at['a2'], .44), (F('a2', 13), .64), (F('a2', 16.6), .3), (at['pool'], .36), (F('pool', 11), .54), (F('pool', 12.6), .3), (at['a3'], .54), (F('a3', 13), .74), (F('a3', 16.6), .3)]), early=.09)
    s.pluck('piano', 'piano', touch(tune('A5:1.5 D6:2.5 | r:4 | r:4 | r:4 | r:4 | F#5:1.5 A5:2.5 | r:4 | r:4 | A5:1.5 D6:2.5 | ~:4', at['coda'], bar=BAR), .30, BAR)
            + [(F('pool', n) + o, 3, p, .26) for n, o, p in ((2, 1.5, 78), (2, 3, 81), (4, 1.5, 78), (4, 3, 86), (8, 1.5, 76), (8, 3, 81), (12, 1.5, 78), (12, 3, 81))], ring=lifts)
    hp = [(F('pool', i + 1) + .06 * k, 3.8, n, .34) for i, c in enumerate(POOL) for k, n in enumerate(V[c])]
    hp += [(F('a3', i + 1) - .2 + .05 * k, 3, n, .36) for i in range(0, 16, 2) for k, n in enumerate(sorted({x + o for x in V[VERSE[i]][1:] for o in (0, 12)})[:6])]
    s.pluck('harp', 'harp', hp)

    # ---- held air
    bed(s, HELD, INTRO + VERSE + VERSE + SHIP, 0, Curve([(0, .12), (F('intro', 6), .34), (at['a1'], .26), (F('a1', 8), .34), (F('a1', 13), .46), (at['a2'], .36), (F('a2', 13), .56), (at['ship'], .4), (F('ship', 8), .44), (F('ship', 14), .68), (F('ship', 16.8), .36)]), BAR)
    bed(s, HELD, POOL + VERSE + CODA, at['pool'], Curve([(at['pool'], .24), (F('pool', 11), .42), (F('pool', 12.8), .34), (at['a3'], .56), (F('a3', 8), .58), (F('a3', 13), .78), (F('a3', 16.4), .42), (at['coda'], .34), (F('coda', 6), .36), (END - .5, .03)]), BAR)
    roots(s, V, VERSE[8:] + VERSE + SHIP, F('a1', 9), Curve([(F('a1', 9), .28), (at['a2'], .42), (F('a2', 13), .56), (at['ship'], .44), (F('ship', 14), .66), (F('ship', 16.8), .36)]), BAR)
    roots(s, V, VERSE + CODA[:-1], at['a3'], Curve([(at['a3'], .58), (F('a3', 13), .72), (F('a3', 16), .44), (F('coda', 9.8), .06)]), BAR)
    return s.perform()


BALANCE = {**LEVELS, 'guitar': -28.5, 'horn': -25.5, 'marimba': -32}
RIDE = [('intro', 3), ('a1', 1), ('a2', 0), ('ship', .5), ('pool', 1.5), ('a3', -.5), ('coda', 3)]
