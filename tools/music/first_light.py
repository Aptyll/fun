"""First Light: the theme of Bellfrost. G major, a slow pastorale in six.

The tune is a carol grown from Amber Road's call: D G A here, where that one rose A D E. Cold and warmth are one note apart.
Over the snow the harmony has a C sharp in it (the lake, blue and still). By the cabin it becomes C natural, under the very
same melody. The great bell never sounds, because it has been silent since the mist: a horn, far off, calls in its place.
At sunrise the tune arrives in D, so the call is heard at its own pitch, A D E.

  intro 6 | piano and celesta 16 | oboe 16 | the cabin, cello then violins 16 | the frozen lake 12 | sunrise, all 20 | coda 12
One beat is an eighth note, so a bar has six.
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import arpeggio, chord, pad, tune

V = {k: chord(v) for k, v in {
    # around G
    'G': 'G2 D3 G3 B3 D4', 'Gadd9': 'G2 D3 A3 B3 D4', 'Em7': 'E2 B2 G3 B3 D4', 'A7/G': 'G2 E3 A3 C#4 E4', 'Bm7': 'B2 F#3 A3 B3 D4', 'G/B': 'B2 D3 G3 B3 D4',
    'A7/C#': 'C#3 E3 G3 A3 E4', 'Dsus': 'D3 A3 D4 E4 A4', 'D7': 'D3 A3 C4 D4 F#4', 'D7sus': 'D3 A3 C4 D4 G4', 'Am7': 'A2 E3 G3 C4 E4', 'C': 'C3 G3 C4 D4 E4', 'Cmaj7': 'C3 G3 B3 D4 E4',
    'D/C': 'C3 A3 D4 F#4 A4', 'E7': 'E2 B2 G#3 D4 E4', 'Cm6': 'C3 G3 A3 Eb4 G4', 'G/D': 'D3 G3 B3 D4 G4',
    # the lake
    'Em9': 'E2 B2 G3 B3 F#4', 'A/E': 'E2 A2 E3 A3 C#4', 'C/E': 'E2 C3 G3 C4 E4', 'Cmaj9': 'C3 G3 B3 D4 E4', 'Gmaj9': 'G2 D3 B3 D4 F#4', 'Gm6': 'G2 D3 Bb3 D4 E4',
    # around D
    'D': 'D3 A3 D4 F#4 A4', 'Gmaj7': 'G2 D3 B3 D4 F#4', 'D/F#': 'F#2 D3 A3 D4 F#4', 'A': 'A2 E3 A3 C#4 E4', 'A7sus': 'A2 E3 G3 D4 E4', 'A7': 'A2 E3 G3 C#4 E4',
    'Bbmaj7': 'Bb2 F3 D4 F4 A4', 'Gm7': 'G2 D3 Bb3 D4 F4'}.items()}
# What the strings hold: plain chord tones, leaving the colour notes to the harp and the melody.
HELD = {k: chord(v) for k, v in {
    'G': 'G B D', 'Gadd9': 'G B D', 'Em7': 'E G B', 'A7/G': 'G C# E A', 'Bm7': 'B D F#', 'G/B': 'B D G', 'A7/C#': 'C# E A', 'Dsus': 'D A E', 'D7': 'D F# A', 'D7sus': 'D G A',
    'Am7': 'A C E', 'C': 'C E G', 'Cmaj7': 'E G B', 'D/C': 'C F# A D', 'E7': 'E G# D B', 'Cm6': 'C Eb G A', 'G/D': 'D G B', 'Em9': 'B E B', 'A/E': 'E A C#', 'C/E': 'E C G',
    'Cmaj9': 'E G B', 'Gmaj9': 'D B D', 'Gm6': 'G Bb D E', 'D': 'D F# A', 'Gmaj7': 'D B D', 'D/F#': 'F# A D', 'A': 'A C# E', 'A7sus': 'A D E', 'A7': 'A C# G E',
    'Bbmaj7': 'D F D', 'Gm7': 'G Bb D F'}.items()}

INTRO = 'Gadd9 A7/G Gadd9 A7/G Gadd9 Dsus'.split()
COLD = 'G Em7 A7/G Bm7 G/B Em7 A7/C# Dsus G Em7 A7/G G/B Am7 Em7 D7sus G'.split()
WARM = 'G Em7 C G/B G Em7 A7/C# Dsus G Em7 Cmaj7 G/B Am7 Em7 D7sus G'.split()
CABIN = 'C G/B Am7 Em7 C D/C Bm7 E7 Am7 D7 G/B Cmaj7 Am7 Cm6 G/D Dsus'.split()
LAKE = 'Em9 A/E Em9 C/E Cmaj9 Bm7 Gmaj9 Gm6 A7sus A7sus A7 A7'.split()
DAWN = 'D Bm7 Gmaj7 D/F# D/F# Bm7 Em7 A D Bm7 Gmaj7 D/F# Em7 Bm7 A7sus Bbmaj7 Gm7 A7sus A7 D'.split()
CODA = 'Gadd9 A7/G Gadd9 A7/G G Em7 C Cm6 G/D C G Gadd9'.split()

SONG = '''D5:2 G5:1 A5:3 | B5:2 A5:1 G5:3 | E5:2 A5:1 G5:2 E5:1 | D5:6 | D5:2 G5:1 A5:3 | B5:2 D6:1 B5:3 | A5:2 G5:1 E5:1.5 F#5:.5 G5:1 | A5:5 r:1
      | D5:2 G5:1 A5:3 | B5:2 A5:1 G5:3 | E5:2 G5:1 B5:3 | B5:1.5 A5:.5 G5:1 D5:3 | E5:2 F#5:1 G5:2 A5:1 | B5:2 G5:1 E5:3 | D5:2 G5:1 F#5:2 A5:1 | G5:5 r:1'''
# the shepherd's version: the same steps with a lilt
PIPE = '''D5:1.5 E5:.5 G5:1 A5:3 | B5:1.5 C6:.5 A5:1 G5:3 | E5:1.5 F#5:.5 A5:1 G5:2 E5:1 | D5:4 r:2 | D5:1.5 E5:.5 G5:1 A5:2 G5:.5 A5:.5 | B5:2 D6:1 B5:3 | A5:1.5 B5:.5 G5:1 E5:1.5 F#5:.5 G5:1 | A5:4 r:2
      | D5:1.5 E5:.5 G5:1 A5:3 | B5:1.5 C6:.5 A5:1 G5:3 | E5:2 G5:1 B5:3 | B5:1.5 A5:.5 G5:1 D5:3 | E5:1.5 F#5:.5 G5:1 G5:2 A5:1 | B5:2 G5:1 E5:3 | D5:1.5 E5:.5 G5:1 F#5:2 A5:1 | G5:4 r:2'''
HEARTH_LOW = '''G4:2 D4:1 E4:3 | D4:1.5 C4:.5 B3:1 D4:3 | E4:2 B3:1 C4:3 | B3:1.5 A3:.5 G3:1 B3:3 | G4:2 D4:1 E4:3 | A4:2 G4:1 F#4:3 | F#4:2 D4:1 B3:3 | B3:2 D4:1 G#4:3'''
HEARTH_HIGH = '''A5:3 G5:2 E5:1 | F#5:2 A5:1 D5:3 | B4:2 D5:1 G5:3 | E5:2 G5:1 B5:3 | A5:2 G5:1 E5:3 | Eb5:2 G5:1 A5:3 | G5:2 D5:1 B4:3 | A4:5 r:1'''
SUNRISE = '''A4:2 D5:1 E5:3 | F#5:2 E5:1 D5:3 | B4:2 E5:1 D5:2 B4:1 | A4:6 | A4:2 D5:1 E5:3 | F#5:2 A5:1 F#5:3 | E5:2 D5:1 B4:1.5 C#5:.5 D5:1 | E5:5 r:1
      | A4:2 D5:1 E5:3 | F#5:2 E5:1 D5:3 | B4:2 D5:1 F#5:3 | F#5:1.5 E5:.5 D5:1 A4:3 | B4:2 C#5:1 D5:2 E5:1 | F#5:2 D5:1 B4:3 | A4:2 D5:1 E5:3 | D5:6
      | D5:2 E5:1 F5:3 | E5:2 D5:1 E5:3 | A4:2 D5:1 C#5:2 E5:1 | D5:5 r:1'''

BAR, CLASH = 6, 2
at, _b = {}, 0
for name, n in (('intro', 6), ('a1', 16), ('a2', 16), ('cabin', 16), ('lake', 12), ('dawn', 20), ('coda', 12)):
    at[name] = _b
    _b += n * BAR
END = _b
RESUME = [at[k] + 8 * BAR for k in ('a1', 'a2', 'cabin', 'dawn')]  # besides section starts, phrases that can be picked up after a fight


def bars(section, n):
    return at[section] + (n - 1) * BAR


def clock():
    p = [(0, 112), (12, 122)]
    for s, n, bpm, ease in (('a1', 1, 124, .86), ('a1', 5, 126, .95), ('a1', 9, 127, .9), ('a1', 13, 127, .96), ('a2', 1, 130, .85), ('a2', 5, 131, .95), ('a2', 9, 132, .9), ('a2', 13, 131, .96),
                            ('cabin', 1, 130, .82), ('cabin', 5, 133, .94), ('cabin', 9, 136, .9), ('cabin', 13, 132, .94), ('lake', 1, 114, .76), ('lake', 5, 118, .94),
                            ('dawn', 5, 134, .95), ('dawn', 9, 136, .9), ('dawn', 13, 137, .96), ('coda', 1, 118, .7), ('coda', 5, 118, .9)):
        e = bars(s, n)
        p += [(e - 4, bpm if n > 1 else p[-1][1]), (e - .5, bpm * ease), (e + 3, bpm)]
    p += [(bars('lake', 9), 122), (bars('lake', 11), 126), (bars('lake', 12) + 1, 112), (bars('dawn', 1) - .7, 84), (bars('dawn', 1) + 4, 130)]
    p += [(bars('dawn', 15), 130), (bars('dawn', 16) + 1, 116), (bars('dawn', 18), 118), (bars('dawn', 20), 100)]
    p += [(bars('coda', 8), 112), (bars('coda', 9), 104), (bars('coda', 11), 96), (END, 80)]
    return Clock(sorted(p), END)


def lilt(notes, vel, top_lift=.010):
    """The weight of a slow six: first beat, then the fourth, the others light. Higher notes carry a little more."""
    top = max(n[2] for n in notes)
    return [(b, d, n, vel * (1 - top_lift * (top - n)) * {0: 1.0, 3: .95}.get(b % 6, .86) * (1.03 if d >= 3 else 1)) for b, d, n in notes]


def compose():
    s = Stage(clock(), END, tail=7, seed=31)
    lifts = [i * BAR for i in range(END // BAR + 3)]
    fall = [[0, 2, 3, 4, 3, 2], [0, 1, 3, 4, 2, 3]]
    soft = (1, .72, .8, .9, .78, .7)

    # ---- piano: the carol, alone in the snow, and later the warmth under the strings
    rh = lilt(tune(SONG, at['a1'], bar=BAR), .46)
    # a second voice below, a third or sixth away, only where the tune holds still
    rh += [(bars('a1', n) + o, d, p, .24) for n, o, d, p in ((4, 2, 4, 69), (4, 3, 3, 66), (8, 2, 3, 74), (8, 3, 2, 76), (12, 3, 3, 71), (16, 2, 3, 71), (16, 3, 3, 74))]
    # answers in the oboe's rests
    rh += [(bars('a2', n) + o, d, p, .27) for n, o, d, p in ((4, 3, 2, 79), (4, 5, 1, 81), (8, 3, 2, 81), (8, 5, 1, 86), (12, 3, 2, 83), (12, 5, 1, 86), (16, 3, 2, 83), (16, 5, 1, 86))]
    rh += lilt(tune('D5:2 G5:1 A5:3 | r:6 | D5:2 G5:1 B5:3 | r:6 | D5:2 G5:1 A5:3 | B5:2 A5:1 G5:3 | E5:2 A5:1 G5:3 | Eb5:2 G5:1 A5:3 | G5:6 | E5:3 G5:3 | D5:6', at['coda'], bar=BAR), .36)
    rh += [(bars('coda', 12) + .5 * k, 9, n, .26 - .02 * k) for k, n in enumerate(chord('D5 G5 A5 D6'))]
    s.pluck('piano', 'piano', rh, ring=lifts)
    lh = []
    for i, c in enumerate(CABIN):
        n = V[c]
        lh += [(bars('cabin', i + 1), 6, n[0], .36)] + [(bars('cabin', i + 1) + k, 6 - k, n[j], .25 * soft[k]) for k, j in ((1, 1), (2, 2), (3, 3), (4, 4), (5, 3))]
    for i, c in enumerate(DAWN):
        n = V[c]
        low = n[0] - (12 if n[0] >= 43 else 0)
        lh += [(bars('dawn', i + 1), 6, low, .46), (bars('dawn', i + 1) + .02, 6, low + 12, .34)]
        lh += [(bars('dawn', i + 1) + k, 6 - k, n[j], .32 * soft[k]) for k, j in ((1, 1), (2, 2), (3, 3), (4, 4), (5, 3))]
    for i, c in enumerate(CODA[4:]):
        lh += [(bars('coda', 5 + i) + .1 * k, 6 if i < 7 else 12, n, .26) for k, n in enumerate(V[c][:3])]
    s.pluck('piano low', 'piano', lh, ring=lifts)

    # ---- celesta: frost on the carol, an octave above it
    cel = [(b, min(d, 3), n + 12, .30) for b, d, n in tune(SONG, at['a1'], bar=BAR)]
    frost = [(1, 1, 81), (1, 2, 86), (1, 4, 83), (2, 1, 88), (2, 2, 85), (2, 4, 81), (3, 4, 86), (3, 5, 83), (4, 4, 88), (4, 5, 85), (5, 1, 86), (5, 2, 83), (6, 1, 88), (6, 3, 86), (6, 5, 93)]
    cel += [(bars('intro', n) + o, 3, p, .27) for n, o, p in frost]
    for i, c in enumerate(LAKE[:8]):  # slow drips over the ice
        t = [x + 24 for x in V[c][2:5]]
        cel += [(bars('lake', i + 1) + o, 3, t[j], .30) for o, j in ((1, 2), (2.5, 0), (4, 1))]
    cel += [(bars('coda', n) + o, 3, p, .27) for n, o, p in ((2, 1, 88), (2, 2, 85), (2, 4, 81), (4, 1, 88), (4, 3, 85), (4, 5, 93), (9, 3, 86), (9, 4, 91), (10, 3, 88), (10, 5, 84), (11, 3, 91), (12, 4, 95))]
    s.soundfont('celesta', 8, cel, loose=.010)

    # ---- harp: the steady fall of snow
    hp = arpeggio([V[c] for c in INTRO], 0, fall, bar=BAR, step=1, vel=.36, accent=soft)
    hp += arpeggio([V[c] for c in COLD], at['a1'], fall, bar=BAR, step=1, vel=.40, accent=soft)
    hp += arpeggio([V[c] for c in WARM], at['a2'], fall, bar=BAR, step=1, vel=.40, accent=soft)
    hp += [(bars('lake', i + 1) + .09 * k, 5.6, n, .36) for i, c in enumerate(LAKE[:8]) for k, n in enumerate(V[c])]
    for i, c in enumerate(LAKE[8:]):  # light gathers: each bar begins higher and stronger
        t = sorted({x + o for x in V[c][1:] for o in (0, 12, 24)})[i:i + 7]
        hp += [(bars('lake', 9 + i) + .5 * k, 2.4, n, .26 + .03 * i + .008 * k) for k, n in enumerate((t + t[-2:0:-1])[:11])]
    for i, c in enumerate(DAWN):
        t = sorted({x + o for x in V[c][1:] for o in (0, 12)})[:7]
        hp += [(bars('dawn', i + 1) + .5 * k + .5, 2.2, n, .32 * (1.1 if k % 6 == 5 else .92)) for k, n in enumerate((t + t[-2:0:-1])[:10])]
    rolls = [(bars('dawn', n) - .5 + .09 * k, 4, x, .44) for n in (1, 9, 16) for k, x in enumerate(sorted({x + o for x in V[DAWN[n - 1]] for o in (0, 12)})[:7])]
    hp += arpeggio([V[c] for c in CODA[:10]], at['coda'], fall, bar=BAR, step=1, vel=.34, accent=soft)
    hp += [(bars('coda', 11) + .16 * k, 11, n, .32) for k, n in enumerate(chord('G2 D3 B3 D4 G4 B4'))]
    s.pluck('harp', 'harp', [(b, min(d, (int(b + .05) // BAR + 1) * BAR - b + .3) if d < 11 else d, n, x) for b, d, n, x in hp] + rolls, loose=.007)

    # ---- small steps in the snow
    def steps(names, start, vel, skip=()):
        return [x for i, c in enumerate(names) if i + 1 not in skip for x in
                ((start + i * BAR, 1, V[c][0] if V[c][0] >= 36 else V[c][0] + 12, vel), (start + i * BAR + 3, 1, V[c][1], vel * .7), (start + i * BAR + 5, 1, V[c][2], vel * .5))]
    s.pluck('pizzicato', 'pizzicato', steps(WARM, at['a2'], .44) + steps(DAWN[:15], at['dawn'], .5), loose=.008)

    # ---- winds
    s.line('oboe', 'oboe', tune(PIPE, at['a2'], bar=BAR), Curve([(at['a2'], .54), (bars('a2', 2.5), .66), (bars('a2', 4), .52), (bars('a2', 6), .74), (bars('a2', 8.5), .54), (bars('a2', 9), .58),
           (bars('a2', 11.5), .8), (bars('a2', 14), .66), (bars('a2', 16.5), .44)]), early=.02)
    s.line('clarinet', 'clarinet', tune('r:6 | G4:3 E4:3 | G4:6 | r:6 | D4:3 G4:3 | G4:3 B4:3 | C#5:3 A4:3 | A4:4 r:2 | r:6 | G4:3 B4:3 | G4:6 | G4:3 B4:3 | C5:6 | B4:3 G4:3 | A4:6 | B4:4 r:2', at['a2'], bar=BAR)
           + tune('r:6 | r:6 | r:6 | r:6 | D4:3 E4:3 | G4:6 | G4:6 | G4:6 | D4:6 | E4:6 | D4:6', at['coda'], bar=BAR),
           Curve([(at['a2'], .34), (bars('a2', 7), .5), (bars('a2', 9), .4), (bars('a2', 13), .54), (bars('a2', 16.6), .3), (bars('coda', 5), .3), (bars('coda', 8), .46), (bars('coda', 11.8), .14)]), early=.02)
    s.line('flute', 'flute', tune('r:6 | r:3 E5:2 A5:1 | B5:6 | r:3 G5:2 C6:1 | D6:6 | B5:3 F#5:3 | A5:5 r:1', at['lake'], bar=BAR)
           + tune('r:6 | r:6 | r:6 | r:3 A5:2 D6:1 | r:6 | r:6 | r:6 | r:3 A5:1 B5:1 C#6:1 | D6:3 C#6:3 | D6:3 A5:3 | B5:3 A5:3 | A5:6 | G5:3 B5:3 | B5:3 F#5:3 | A5:6 | A5:6 | Bb5:6 | A5:6 | G5:6 | F#5:5 r:1', at['dawn'], bar=BAR),
           Curve([(at['lake'], .42), (bars('lake', 3.5), .6), (bars('lake', 4), .5), (bars('lake', 5.5), .74), (bars('lake', 7.8), .36), (at['dawn'], .55), (bars('dawn', 8), .66), (bars('dawn', 16), .72), (bars('dawn', 20.6), .36)]), early=.02)

    # ---- horn: someone calling across the valley, where the bell should be
    h = tune('r:6 | r:6 | D4:2 G4:1 A4:3 | ~:5 r:1 | r:6 | r:6', 0, bar=BAR)
    h += tune('E4:6 | D4:6 | C4:6 | B3:6 | C4:6 | D4:6 | D4:6 | D4:5 r:1 | C4:6 | C4:6 | D4:6 | E4:6 | C4:6 | C4:6 | B3:6 | D4:5 r:1', at['cabin'], bar=BAR)
    h += [(b, d, n - 12) for b, d, n in tune(SUNRISE, at['dawn'], bar=BAR)]
    h += tune('r:6 | r:6 | r:6 | E4:2 G4:1 A4:3 | G4:5 r:1', at['coda'], bar=BAR)
    s.line('horn', 'horn', h, Curve([(0, .34), (bars('intro', 4), .46), (bars('intro', 5), .24), (at['cabin'] - 1, .24), (bars('cabin', 6), .4), (bars('cabin', 8.6), .28), (bars('cabin', 12), .5), (bars('cabin', 16.5), .24),
           (at['dawn'] - 1, .5), (at['dawn'] + 1, .64), (bars('dawn', 6), .76), (bars('dawn', 8.6), .58), (bars('dawn', 11.5), .8), (bars('dawn', 14), .66), (bars('dawn', 17.6), .72), (bars('dawn', 20.6), .36),
           (at['coda'], .3), (bars('coda', 4.6), .42), (bars('coda', 6), .2)]), early=.04)

    # ---- strings
    s.line('cello', 'cellos', tune(HEARTH_LOW, at['cabin'], bar=BAR)
           + tune('C4:6 | A3:6 | G3:3 B3:3 | G3:3 E3:3 | C4:3 E4:3 | Eb4:6 | D4:6 | D4:3 E4:2 r:1', bars('cabin', 9), bar=BAR)
           + tune('''F#3:6 | F#3:3 B3:3 | D4:6 | D4:3 A3:3 | A3:6 | B3:3 D4:3 | G3:3 B3:3 | C#4:3 E4:2 D4:1 | D4:3 A3:3 | B3:6 | B3:3 D4:3 | A3:6 | G3:3 B3:3 | B3:3 D4:3 | D4:6
                  | F4:6 | D4:6 | D4:6 | C#4:6 | A3:6''', at['dawn'], bar=BAR),
           Curve([(at['cabin'], .6), (bars('cabin', 2), .66), (bars('cabin', 4.6), .54), (bars('cabin', 6), .8), (bars('cabin', 8.8), .62), (bars('cabin', 10), .44), (bars('cabin', 14), .6), (bars('cabin', 16.6), .36),
                  (at['dawn'] - 1, .44), (at['dawn'] + 2, .56), (bars('dawn', 11), .72), (bars('dawn', 16.5), .72), (bars('dawn', 20.6), .3)]), early=.09)
    lead = tune(HEARTH_HIGH, bars('cabin', 9), bar=BAR)
    lead += tune('A4:6 | D5:6 | E5:6 | ~:4 r:2', bars('lake', 9), bar=BAR)  # the call, very slowly, as the sky lightens
    lead += tune(SUNRISE, at['dawn'], bar=BAR)
    s.line('violins', 'violins', lead, Curve([(bars('cabin', 9), .6), (bars('cabin', 12.5), .84), (bars('cabin', 14.5), .7), (bars('cabin', 16.8), .36), (bars('lake', 9), .28), (bars('lake', 12), .68), (bars('lake', 12.8), .6),
           (at['dawn'], .74), (bars('dawn', 2.4), .82), (bars('dawn', 4.6), .68), (bars('dawn', 6.3), .92), (bars('dawn', 8.6), .7), (bars('dawn', 9), .76), (bars('dawn', 11.6), .98), (bars('dawn', 14.5), .76),
           (bars('dawn', 17.4), .86), (bars('dawn', 20.7), .36)]), early=.11)
    s.line('violins high', 'violins', [(b, d, n + 12) for b, d, n in tune(SUNRISE, at['dawn'], bar=BAR)],
           Curve([(at['dawn'], .4), (bars('dawn', 6.3), .66), (bars('dawn', 8.6), .48), (bars('dawn', 11.6), .78), (bars('dawn', 15), .56), (bars('dawn', 17.4), .66), (bars('dawn', 20.7), .2)]), early=.11)

    def bed(names, start, dyn, ranges=((47, 57), (55, 64), (62, 69))):
        for i, l in enumerate(pad([(HELD[n], 1) for n in names], start, ranges, bar=BAR)):
            s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, dyn, early=.14, shape=.10)
    bed(INTRO + COLD + WARM + CABIN, 0, Curve([(0, .10), (bars('intro', 4), .32), (at['a1'], .20), (bars('a1', 6), .30), (bars('a1', 8), .26), (bars('a1', 11), .40), (bars('a1', 16), .30),
        (at['a2'], .32), (bars('a2', 6), .46), (bars('a2', 9), .38), (bars('a2', 11.5), .54), (bars('a2', 16), .40), (bars('cabin', 1), .42), (bars('cabin', 6), .54), (bars('cabin', 8.7), .46), (bars('cabin', 12), .64), (bars('cabin', 16.7), .34)]))
    # on the lake the strings thin to a high, still veil
    bed(LAKE[:8], at['lake'], Curve([(at['lake'], .16), (bars('lake', 5), .36), (bars('lake', 8.6), .26)]), ((55, 65), (64, 72), (71, 79)))
    bed(LAKE[8:] + DAWN + CODA, bars('lake', 9), Curve([(bars('lake', 9), .28), (bars('lake', 12.4), .66), (at['dawn'], .64), (bars('dawn', 6), .74), (bars('dawn', 8.6), .6), (bars('dawn', 11.6), .8), (bars('dawn', 14.6), .62),
        (bars('dawn', 17), .72), (bars('dawn', 20.5), .36), (at['coda'] + 2, .26), (bars('coda', 8), .42), (bars('coda', 11), .28), (END - 1, .03)]))

    def roots(names, start, dyn):
        n = []
        for i, k in enumerate(names):
            r = V[k][0] - 12
            r += 12 if r < 28 else 0
            if n and n[-1][2] == r and n[-1][1] < 2 * BAR:
                n[-1] = (n[-1][0], n[-1][1] + BAR, r)
            else:
                n.append((start + BAR * i, BAR, r))
        s.line('bass', 'basses', n, dyn, early=.10, shape=.08)
    roots(WARM[8:] + CABIN, bars('a2', 9), Curve([(bars('a2', 9), .26), (bars('a2', 16), .36), (at['cabin'], .42), (bars('cabin', 12), .6), (bars('cabin', 16.6), .3)]))
    roots(LAKE[8:] + DAWN, bars('lake', 9), Curve([(bars('lake', 9), .24), (bars('lake', 12.5), .66), (at['dawn'], .66), (bars('dawn', 12), .76), (bars('dawn', 20.6), .34)]))
    roots(CODA[4:-1], bars('coda', 5), Curve([(bars('coda', 5), .24), (bars('coda', 8), .38), (bars('coda', 11.8), .06)]))

    # ---- the sun clears the ridge
    s.drum('cymbal', [(at['dawn'], 'swell', .42), (bars('dawn', 16), 'swell', .26)])
    s.pluck('timpani', 'timpani', [(at['dawn'], 3, 50, .44), (bars('dawn', 9), 3, 50, .4), (bars('dawn', 16), 3, 46, .36), (bars('dawn', 18), 3, 45, .3), (bars('dawn', 20), 4, 50, .3)])

    # ---- the blue of the ice
    ice = [n for l in pad([(HELD[c], 1) for c in LAKE], at['lake'], [(69, 76), (74, 82)], bar=BAR) for n in l]
    air = [n for l in pad([(HELD[c], 1) for c in INTRO], 0, [(67, 74), (74, 81)], bar=BAR) for n in l]
    out = [n for l in pad([(HELD[c], 1) for c in CODA], at['coda'], [(67, 74), (74, 81)], bar=BAR) for n in l]
    s.glow('glow', air + ice + out, Curve([(0, .55), (bars('intro', 4), .75), (at['a1'], .35), (at['lake'], .6), (bars('lake', 5), .85), (bars('lake', 12), .5), (at['coda'], .5), (bars('coda', 4), .7), (END - 1, .25)]))
    return s.perform()


strings = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)
DESK = {
    'piano': dict(pan=.04, width=.8, send=-9, eq=lambda x: shelf(bell(highpass(x, 60), 300, -1.5, .8), 4000, 2.5, 'high')),
    'piano low': dict(pan=.04, width=.85, send=-12, eq=lambda x: bell(highpass(x, 38), 180, -2, .8)),
    'celesta': dict(pan=-.30, width=.7, send=-6, eq=lambda x: lowpass(highpass(x, 300), 7000, 2)),
    'harp': dict(pan=.34, width=.6, send=-9, eq=lambda x: highpass(x, 75)),
    'pizzicato': dict(pan=.18, width=.7, send=-10, eq=lambda x: lowpass(highpass(x, 60), 4500)),
    'oboe': dict(pan=.14, send=-7, eq=lambda x: lowpass(bell(highpass(x, 200), 2900, -3, .9), 9000)),
    'clarinet': dict(pan=.24, send=-8, eq=lambda x: bell(highpass(x, 140), 1500, -1.5, .9)),
    'flute': dict(pan=-.14, send=-6, eq=lambda x: bell(highpass(x, 200), 3200, -2.5, .9)),
    'horn': dict(pan=-.32, width=.7, send=-5, eq=lambda x: lowpass(highpass(x, 100), 3200)),
    'violins': dict(pan=-.16, width=.9, send=-8, eq=strings),
    'violins high': dict(pan=.08, width=1.1, send=-6, eq=lambda x: lowpass(strings(x), 7500)),
    'cello': dict(pan=.22, width=.8, send=-10, eq=lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6500, 2)),
    'pad0': dict(pan=.20, width=.9, send=-8, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)),
    'pad1': dict(pan=-.10, width=1.1, send=-8, eq=strings),
    'pad2': dict(pan=-.28, width=1.1, send=-8, eq=strings),
    'bass': dict(pan=.1, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1200)),
    'cymbal': dict(pan=-.1, send=-8, eq=lambda x: lowpass(highpass(x, 250), 9000)),
    'timpani': dict(pan=.1, width=.7, send=-9, eq=lambda x: lowpass(highpass(x, 45), 2500)),
    'glow': dict(width=1.2, send=-7, eq=lambda x: lowpass(highpass(x, 200), 6000)),
}
# Loudness each part should have while it plays, in LUFS before mastering. The melody of the moment leads.
BALANCE = {'piano': -24, 'piano low': -31, 'celesta': -32, 'harp': -31, 'pizzicato': -34, 'oboe': -24.5, 'clarinet': -32, 'flute': -26, 'horn': -28, 'violins': -22, 'violins high': -29,
           'cello': -24.5, 'pad0': -34, 'pad1': -34, 'pad2': -34, 'bass': -32, 'cymbal': -36, 'timpani': -34, 'glow': -38}
RIDE = [('intro', 4), ('a1', 2), ('a2', .5), ('cabin', 1.5), ('lake', 2.5), ('dawn', -.5), ('coda', 3)]
