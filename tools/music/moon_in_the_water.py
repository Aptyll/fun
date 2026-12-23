"""The Moon in the Water: the theme of Moonwater Gardens. A major, a slow nocturne in four.

The harp is the water and never quite stops. Over it a clarinet sings the call (E A B here), always entering just after the
beat, like a reflection. Once in every verse a borrowed minor chord passes like a cloud over the moon.

  intro 4 | clarinet 16 | cello and flute 8 | piano 8 | the fountain, flute 8 | strings and clarinet 16 | coda 7
"""
from engine import Curve, Stage
from notation import arpeggio, chord, pad, tune
from parts import BALANCE as LEVELS, DESK, Form, bed, ring_in_bar, roots, touch

V = {k: chord(v) for k, v in {
    'A': 'A2 E3 A3 B3 C#4 E4', 'A/G#': 'G#2 E3 B3 C#4 E4 B4', 'F#m7': 'F#2 C#3 A3 C#4 E4 A4', 'Dmaj9': 'D3 A3 D4 E4 F#4 A4', 'Dmaj7': 'D3 A3 D4 F#4 A4 C#5', 'E7sus': 'E2 B2 A3 B3 D4 E4',
    'A/C#': 'C#3 A3 C#4 E4 A4 B4', 'E': 'E2 B2 G#3 B3 E4 G#4', 'C#m7': 'C#3 G#3 B3 E4 G#4 B4', 'Bm7': 'B2 F#3 A3 D4 F#4 A4', 'Dm6': 'D3 A3 B3 D4 F4 A4', 'E7': 'E2 B2 G#3 B3 D4 G#4',
    'Amaj7': 'A2 E3 G#3 C#4 E4 G#4', 'C#7': 'C#3 G#3 B3 C#4 F4 G#4', 'Fmaj7': 'F2 C3 A3 C4 E4 A4', 'G6': 'G2 D3 B3 D4 E4 G4', 'Em7': 'E2 B2 G3 B3 D4 G4', 'Dm9': 'D3 A3 C4 F4 A4 C5'}.items()}
HELD = {k: chord(v) for k, v in {
    'A': 'A C# E', 'A/G#': 'G# C# E', 'F#m7': 'F# A C#', 'Dmaj9': 'A D F#', 'Dmaj7': 'A D F#', 'E7sus': 'E A B', 'A/C#': 'C# E A', 'E': 'E G# B', 'C#m7': 'C# E G#', 'Bm7': 'B D F#',
    'Dm6': 'D F A', 'E7': 'E G# B', 'Amaj7': 'E C# G#', 'C#7': 'C# F G#', 'Fmaj7': 'C A E', 'G6': 'G B D', 'Em7': 'E G B', 'Dm9': 'D F A'}.items()}

VERSE = 'A A/G# F#m7 Dmaj9 Dmaj7 E7sus A/C# E A C#m7 F#m7 Dmaj7 Bm7 Dm6 E7sus A'.split()
DEEP = 'F#m7 Bm7 E7 A Dmaj7 Bm7 C#7 E7sus'.split()
FOUNTAIN = 'Fmaj7 G6 Fmaj7 Em7 Dm9 Fmaj7 E7sus E7'.split()
INTRO, CODA = 'A Dm6 A E7sus'.split(), 'A Dm6 A Dm6 Dmaj9 A A'.split()

SONG = '''r:1 E4:1 A4:1 B4:1 | C#5:3 B4:1 | A4:2 E4:2 | E4:3 r:1 | r:1 F#4:1 A4:1 C#5:1 | D5:2.5 C#5:.5 B4:1 | C#5:2 A4:2 | B4:3 r:1
      | r:1 E4:1 A4:1 B4:1 | E5:3 C#5:1 | A4:2 B4:1 C#5:1 | F#5:3 E5:1 | D5:2 B4:1 F#4:1 | F4:2 A4:1 B4:1 | C#5:1 B4:2 A4:1 | A4:3 r:1'''
BAR, CLASH = 4, 1.5
F = Form(BAR, (('intro', 4), ('a1', 16), ('b1', 8), ('a2', 8), ('fountain', 8), ('a3', 16), ('coda', 7)))
at, END = F.at, F.end
RESUME = [F('a1', 9), F('a3', 9)]


def clock():
    return F.clock([('a1', 1, 63, .9), ('a1', 5, 64, .95), ('a1', 9, 65, .9), ('a1', 13, 64, .95), ('b1', 1, 66, .86), ('b1', 5, 68, .95), ('a2', 1, 63, .84), ('a2', 5, 64, .94),
                    ('fountain', 1, 68, .86), ('fountain', 5, 70, .95), ('a3', 1, 65, .78), ('a3', 5, 67, .95), ('a3', 9, 68, .9), ('a3', 13, 66, .94), ('coda', 1, 60, .82), ('coda', 5, 56, .9)], 58, 42)


def compose():
    s = Stage(clock(), END, tail=7, seed=41)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    flow = [[0, 1, 2, 3, 5, 4, 3, 2], [0, 1, 3, 2, 4, 5, 4, 3]]
    ripple = (1, .7, .78, .82, .92, .8, .74, .68)
    water = lambda names, start, vel: arpeggio([V[c] for c in names], start, flow, bar=BAR, step=.5, vel=vel, accent=ripple)

    hp = water(INTRO, 0, .36) + water(VERSE, at['a1'], .40) + water(DEEP, at['b1'], .38) + water(VERSE[8:], at['a2'], .34) + water(VERSE, at['a3'], .44) + water(CODA[:5], at['coda'], .33)
    for i, c in enumerate(FOUNTAIN):  # the fountain climbs and falls twice in each bar
        t = sorted({x + o for x in V[c][1:] for o in (0, 12)})[:9]
        hp += [(F('fountain', i + 1) + .25 * k, 1.6, t[j], (.27 + .006 * j) * (1.1 if k % 8 == 0 else 1)) for k, j in enumerate([0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1][:15]) if j < len(t)]
        hp += [(F('fountain', i + 1), 4, V[c][0], .34)]
    hp = ring_in_bar(hp, BAR) + [(F('coda', 6) + .2 * k, 7.5, n, .32) for k, n in enumerate(chord('A2 E3 B3 C#4 E4 A4 B4'))]
    s.pluck('harp', 'harp', hp, loose=.008)

    # ---- the song
    s.line('clarinet', 'clarinet', tune(SONG, at['a1'], bar=BAR), Curve([(at['a1'], .52), (F('a1', 2.5), .66), (F('a1', 4.5), .5), (F('a1', 6), .7), (F('a1', 8.6), .5), (F('a1', 10), .72), (F('a1', 12.4), .84),
           (F('a1', 14), .6), (F('a1', 16.8), .4)]), early=.02)
    s.line('clarinet', 'clarinet', tune('''E4:4 | E4:4 | C#4:4 | A3:3 r:1 | A4:4 | A4:2 G#4:2 | E4:4 | E4:2 G#4:2 | E4:4 | G#4:4 | E4:2 G#4:1 A4:1 | A4:4 | F#4:4 | F4:4 | E4:4 | E4:3 r:1''', at['a3'], bar=BAR)
           + tune('r:4 | r:1 A4:1 B4:2 | r:4 | r:1 F4:1 A4:2 | E4:4 | C#4:4', at['coda'], bar=BAR),
           Curve([(at['a3'], .34), (F('a3', 12), .54), (F('a3', 16.7), .3), (at['coda'], .44), (F('coda', 6.8), .14)]), early=.02)
    s.line('cello', 'cellos', tune('C#4:2 G#3:1 A3:1 | B3:1 C#4:1 D4:2 | E4:2 D4:1 B3:1 | C#4:3 r:1 | A4:2 F#4:1 E4:1 | D4:2 C#4:1 B3:1 | F#3:1 G#3:1 F4:2 | E4:3 r:1', at['b1'], bar=BAR)
           + tune('''A3:4 | G#3:4 | A3:2 C#4:2 | A3:4 | F#3:2 A3:2 | A3:2 B3:2 | C#4:4 | B3:3 G#3:1 | A3:4 | B3:4 | C#4:4 | D4:2 A3:2 | B3:4 | B3:2 A3:2 | A3:4 | A3:4''', at['a3'], bar=BAR),
           Curve([(at['b1'], .6), (F('b1', 2.6), .7), (F('b1', 4.5), .54), (F('b1', 5.4), .82), (F('b1', 7.6), .7), (F('b1', 8.6), .4), (at['a3'], .44), (F('a3', 12.4), .66), (F('a3', 16.7), .3)]), early=.09)
    s.line('flute', 'flute', tune('r:4 | r:4 | r:4 | r:1 E5:1 A5:1 B5:1 | C#6:2 A5:2 | r:4 | r:4 | r:1 B4:1 D5:1 E5:1', at['b1'], bar=BAR)
           + tune('r:1 C5:1 F5:1 G5:1 | B5:3 A5:1 | A5:2 E5:2 | G5:3 r:1 | r:1 D5:1 F5:1 A5:1 | C6:2 A5:2 | B5:2 A5:1 E5:1 | G#5:3 r:1', at['fountain'], bar=BAR)
           + tune('r:4 | r:4 | r:2 A5:1 C#6:1 | A5:3 r:1 | r:4 | r:4 | r:2 E5:1 A5:1 | G#5:3 r:1 | C#5:4 | E5:4 | r:4 | C#6:2 A5:2 | F#5:4 | D5:4 | E5:4 | C#5:3 r:1', at['a3'], bar=BAR),
           Curve([(at['b1'], .5), (F('b1', 5), .56), (F('b1', 8), .5), (at['fountain'], .54), (F('fountain', 2.4), .7), (F('fountain', 4.5), .5), (F('fountain', 6.2), .78), (F('fountain', 8.6), .5), (at['a3'], .4), (F('a3', 12), .56), (F('a3', 16.7), .26)]), early=.02)
    s.line('violins', 'violins', [(b, d, n + 12) for b, d, n in tune(SONG, at['a3'], bar=BAR)],
           Curve([(at['a3'], .6), (F('a3', 2.4), .74), (F('a3', 4.5), .58), (F('a3', 6), .8), (F('a3', 8.6), .6), (F('a3', 10), .84), (F('a3', 12.4), .98), (F('a3', 14.2), .7), (F('a3', 16.8), .36)]), early=.12)

    rh = touch(tune(' | '.join(SONG.replace('\n', ' ').split('|')[8:]), at['a2'], bar=BAR), .44, BAR)
    rh = [(b, d, n + 12, v) for b, d, n, v in rh] + [(b, d, n, v * .5) for b, d, n, v in rh]
    rh += [(F('a1', n) + o, d, p, .24) for n, o, d, p in ((4, 2, 2, 81), (4, 3, 1, 85), (8, 2, 2, 80), (8, 3, 1, 83), (16, 1, 3, 76), (16, 2, 2, 81), (16, 3, 1, 83))]
    rh += touch(tune('r:1 E5:1 A5:1 B5:1 | A5:4 | r:1 E5:1 A5:1 C#6:1 | B5:4 | A5:2 F#5:1 E5:1 | E5:4', at['coda'], bar=BAR), .33, BAR) + [(F('coda', 7), 5, 81, .22), (F('coda', 7) + 1, 5, 88, .17)]
    s.pluck('piano', 'piano', rh, ring=lifts)
    lh = [(F('a2', i + 1) + o, 4 - o, V[c][j], v) for i, c in enumerate(VERSE[8:]) for o, j, v in ((0, 0, .34), (.04, 1, .24), (2, 2, .2))]
    lh += [(F('a3', i + 1) + o, 4 - o, V[c][j], v) for i, c in enumerate(VERSE) for o, j, v in ((0, 0, .36), (.04, 1, .28))]
    s.pluck('piano low', 'piano', lh, ring=lifts)

    bed(s, HELD, INTRO + VERSE + DEEP + VERSE[8:], 0, Curve([(0, .1), (F('intro', 3), .28), (at['a1'], .24), (F('a1', 6), .36), (F('a1', 8), .3), (F('a1', 12), .5), (F('a1', 16), .3), (at['b1'], .36), (F('b1', 6), .5),
        (at['a2'], .26), (F('a2', 4.4), .42), (F('a2', 8.8), .26)]), BAR)
    bed(s, HELD, FOUNTAIN + VERSE + CODA, at['fountain'], Curve([(at['fountain'], .24), (F('fountain', 6), .46), (F('fountain', 8.6), .4), (at['a3'], .48), (F('a3', 6), .6), (F('a3', 8.6), .5), (F('a3', 12.2), .74), (F('a3', 16), .42),
        (at['coda'], .3), (F('coda', 6), .24), (END - .5, .03)]), BAR)
    roots(s, V, VERSE[8:] + DEEP, F('a1', 9), Curve([(F('a1', 9), .24), (F('a1', 12), .4), (at['b1'], .38), (F('b1', 8.8), .28)]), BAR)
    roots(s, V, FOUNTAIN + VERSE + CODA[:4], at['fountain'], Curve([(at['fountain'], .28), (F('fountain', 8), .46), (at['a3'], .46), (F('a3', 12), .64), (F('a3', 16), .34), (F('coda', 4.8), .08)]), BAR)
    veil = lambda names, start: [n for l in pad([(HELD[c], 1) for c in names], start, [(64, 71), (71, 78)], bar=BAR) for n in l]
    s.glow('glow', veil(INTRO, 0) + veil(FOUNTAIN, at['fountain']) + veil(CODA, at['coda']), Curve([(0, .5), (F('intro', 3), .75), (at['a1'], .4), (at['fountain'], .6), (F('fountain', 6), .85), (at['a3'], .4), (at['coda'], .6), (END - .5, .2)]))
    return s.perform()


BALANCE = {**LEVELS, 'harp': -29.5, 'piano': -24.5}
RIDE = [('intro', 3.5), ('a1', 1), ('b1', .5), ('a2', 2), ('fountain', .5), ('a3', -.5), ('coda', 3)]
